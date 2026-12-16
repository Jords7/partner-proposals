"use server";

import { randomBytes } from "node:crypto";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { and, eq, gt, max } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "@/lib/db";
import { requireMember, startSession, endSession } from "@/lib/auth/session";
import { hashPassword, newToken, sha256, verifyPassword } from "@/lib/auth/crypto";
import { notify } from "@/lib/slack/notify";
import { getProposal, getSettings, publishedCount } from "@/lib/data";
import { checks } from "@/lib/checks";
import { STATUS_ORDER, STATUS_LABEL } from "@/lib/labels";
import type { Member } from "@/lib/db/schema";

const str = (max = 5000) => z.string().trim().max(max);
const bool = z.preprocess((v) => v === "on" || v === "true" || v === true, z.boolean());
const int = z.coerce.number().int().min(0).max(10_000_000);

function form<T extends z.ZodRawShape>(shape: T, fd: FormData) {
  return z.object(shape).parse(Object.fromEntries(fd.entries()));
}

// ---------- Sign in ----------

export type LoginState = { error?: string };

export async function signIn(_: LoginState, fd: FormData): Promise<LoginState> {
  const parsed = z
    .object({ email: z.string().trim().toLowerCase().email(), password: z.string().min(1).max(200) })
    .safeParse({ email: fd.get("email"), password: fd.get("password") });
  if (!parsed.success) return { error: "Check your email and password." };
  const [m] = await db.select().from(schema.members).where(eq(schema.members.email, parsed.data.email));
  if (m?.lockedUntil && m.lockedUntil > new Date()) return { error: "Too many tries. Wait 15 minutes and try again." };
  const ok = await verifyPassword(parsed.data.password, m?.passwordHash ?? null);
  if (!m || !ok) {
    if (m) {
      const fails = m.failedLogins + 1;
      await db
        .update(schema.members)
        .set({ failedLogins: fails >= 8 ? 0 : fails, lockedUntil: fails >= 8 ? new Date(Date.now() + 15 * 60e3) : null })
        .where(eq(schema.members.id, m.id));
    }
    return { error: "Check your email and password." };
  }
  await db.update(schema.members).set({ failedLogins: 0, lockedUntil: null }).where(eq(schema.members.id, m.id));
  await startSession(m.id);
  redirect("/");
}

export type SetPasswordState = { error?: string };

/** From a one-time link: sets the password and signs in. */
export async function setPassword(_: SetPasswordState, fd: FormData): Promise<SetPasswordState> {
  const token = String(fd.get("token") ?? "");
  const pw = String(fd.get("password") ?? "");
  if (pw.length < 12) return { error: "Use at least 12 characters." };
  if (pw.length > 200) return { error: "That's too long." };
  const [m] = await db
    .select()
    .from(schema.members)
    .where(and(eq(schema.members.inviteTokenHash, sha256(token)), gt(schema.members.inviteExpiresAt, new Date())));
  if (!m) return { error: "This link has expired or been used. Ask for a new one." };
  await db
    .update(schema.members)
    .set({ passwordHash: await hashPassword(pw), inviteTokenHash: null, inviteExpiresAt: null, failedLogins: 0, lockedUntil: null })
    .where(eq(schema.members.id, m.id));
  await startSession(m.id);
  redirect("/");
}

export type InviteState = { url?: string; error?: string };

/** Makes a one-time link to set or reset a password. Shown once. Nothing is sent. */
export async function createInviteLink(_: InviteState, fd: FormData): Promise<InviteState> {
  const me = await requireMember();
  const id = z.string().uuid().parse(fd.get("memberId"));
  if (me.role !== "studio" && id !== me.id) return { error: "Only the studio can make links for others." };
  const token = newToken();
  await db
    .update(schema.members)
    .set({ inviteTokenHash: sha256(token), inviteExpiresAt: new Date(Date.now() + 7 * 864e5) })
    .where(eq(schema.members.id, id));
  const base = process.env.APP_URL ?? "http://localhost:3000";
  return { url: `${base}/welcome/${token}` };
}

export async function signOut() {
  await endSession();
  redirect("/login");
}

// ---------- Leads and notes ----------

const STATUS = STATUS_ORDER;

export async function createLead(fd: FormData) {
  const me = await requireMember();
  const v = form(
    {
      company: str(200).min(1),
      contactName: str(200).default(""),
      contactEmail: str(320).default(""),
      website: str(500).default(""),
      source: str(200).default(""),
      summary: str().default(""),
      branding: z.enum(["partner", "co_branded"]).default("partner"),
    },
    fd,
  );
  const [lead] = await db.insert(schema.leads).values({ ...v, createdBy: me.id }).returning();
  await notify({
    kind: "lead_created",
    label: `added a new lead: ${lead.company}`,
    actor: me,
    leadId: lead.id,
    path: `/leads/${lead.id}`,
  });
  redirect(`/leads/${lead.id}`);
}

export async function updateLead(fd: FormData) {
  const me = await requireMember();
  const v = form(
    {
      id: z.string().uuid(),
      company: str(200).min(1),
      contactName: str(200).default(""),
      contactEmail: str(320).default(""),
      website: str(500).default(""),
      source: str(200).default(""),
      summary: str().default(""),
      branding: z.enum(["partner", "co_branded"]),
      feeTier: z.enum(["standard", "higher"]),
      feeReason: str(300).default(""),
      feeAgreed: bool.default(false),
    },
    fd,
  );
  const [before] = await db.select().from(schema.leads).where(eq(schema.leads.id, v.id));
  if (v.feeTier === "higher" && !v.feeReason) throw new Error("Pick which of the three reasons applies");
  await db
    .update(schema.leads)
    .set({ ...v, updatedAt: new Date() })
    .where(eq(schema.leads.id, v.id));
  if (before && (before.feeTier !== v.feeTier || before.feeAgreed !== v.feeAgreed)) {
    const s = await getSettings();
    const pct = v.feeTier === "higher" ? s.feeHigherPct : s.feeStandardPct;
    await notify({
      kind: "fee_set",
      label: `set the fee on ${v.company} to ${Number(pct)}%${v.feeAgreed ? " (agreed)" : " (to agree)"}`,
      actor: me,
      leadId: v.id,
      path: `/leads/${v.id}`,
      tagOther: !v.feeAgreed,
    });
  }
  revalidatePath(`/leads/${v.id}`);
  revalidatePath("/");
}

export async function setLeadStatus(fd: FormData) {
  const me = await requireMember();
  const v = form({ id: z.string().uuid(), status: z.enum(STATUS) }, fd);
  const [lead] = await db
    .update(schema.leads)
    .set({ status: v.status, updatedAt: new Date() })
    .where(eq(schema.leads.id, v.id))
    .returning();
  await notify({
    kind: "lead_status",
    label: `moved ${lead.company} to ${STATUS_LABEL[v.status]}`,
    actor: me,
    leadId: v.id,
    path: `/leads/${v.id}`,
  });
  revalidatePath(`/leads/${v.id}`);
  revalidatePath("/");
}

export async function addNote(fd: FormData) {
  const me = await requireMember();
  const v = form({ leadId: z.string().uuid(), body: str(10000).min(1), kind: z.enum(["note", "question"]) }, fd);
  await db.insert(schema.notes).values({ ...v, memberId: me.id });
  const [lead] = await db.select().from(schema.leads).where(eq(schema.leads.id, v.leadId));
  await db.update(schema.leads).set({ updatedAt: new Date() }).where(eq(schema.leads.id, v.leadId));
  await notify({
    kind: v.kind === "question" ? "question_added" : "note_added",
    label: v.kind === "question" ? `asked a question on ${lead.company}` : `added a note on ${lead.company}`,
    actor: me,
    leadId: v.leadId,
    path: `/leads/${v.leadId}`,
    tagOther: v.kind === "question",
  });
  revalidatePath(`/leads/${v.leadId}`);
}

export async function resolveNote(fd: FormData) {
  const me = await requireMember();
  const v = form({ id: z.string().uuid(), leadId: z.string().uuid() }, fd);
  await db.update(schema.notes).set({ resolved: true }).where(eq(schema.notes.id, v.id));
  const [lead] = await db.select().from(schema.leads).where(eq(schema.leads.id, v.leadId));
  await notify({
    kind: "question_resolved",
    label: `marked a question on ${lead.company} as answered`,
    actor: me,
    leadId: v.leadId,
    path: `/leads/${v.leadId}`,
  });
  revalidatePath(`/leads/${v.leadId}`);
}

// ---------- Rate card ----------

const serviceShape = {
  group: str(100).min(1),
  name: str(200).min(1),
  description: str(2000).default(""),
  deliveredBy: str(100).min(1),
  ownerRole: z.enum(["studio", "partner"]),
  unit: z.enum(["fixed", "per_page", "per_day", "per_item"]),
  basePriceUsd: int,
  feeApplies: bool.default(false),
  priceAgreed: bool.default(false),
  active: bool.default(false),
  durationWeeks: z.preprocess((v) => (v === "" || v == null ? null : v), z.coerce.number().min(0).max(52).nullable()),
};

export async function saveService(fd: FormData) {
  const me = await requireMember();
  const id = fd.get("id") ? z.string().uuid().parse(fd.get("id")) : null;
  const v = form(serviceShape, fd);
  const values = { ...v, durationWeeks: v.durationWeeks == null ? null : String(v.durationWeeks) };
  if (!id) {
    const [s] = await db.insert(schema.services).values(values).returning();
    await db.insert(schema.rateCardChanges).values({
      serviceId: s.id,
      memberId: me.id,
      field: "created",
      newValue: `${s.name} $${s.basePriceUsd}`,
    });
    await notify({ kind: "rate_card", label: `added ${s.name} to the rate card`, actor: me, path: "/rate-card" });
  } else {
    const [before] = await db.select().from(schema.services).where(eq(schema.services.id, id));
    await db
      .update(schema.services)
      .set({ ...values, updatedAt: new Date() })
      .where(eq(schema.services.id, id));
    const changed = (Object.keys(values) as (keyof typeof values)[]).filter(
      (k) => String(before[k] ?? "") !== String(values[k] ?? ""),
    );
    if (changed.length) {
      await db.insert(schema.rateCardChanges).values(
        changed.map((k) => ({
          serviceId: id,
          memberId: me.id,
          field: k,
          oldValue: String(before[k] ?? ""),
          newValue: String(values[k] ?? ""),
        })),
      );
      if (changed.includes("basePriceUsd") || changed.includes("feeApplies")) {
        await notify({
          kind: "rate_card",
          label: `changed the price of ${v.name} on the rate card`,
          actor: me,
          path: "/rate-card",
          tagOther: true,
        });
      }
    }
  }
  revalidatePath("/rate-card");
}

// ---------- Settings ----------

export async function saveSettings(fd: FormData) {
  const me = await requireMember();
  const v = form(
    {
      feeStandardPct: z.coerce.number().min(0).max(50),
      feeHigherPct: z.coerce.number().min(0).max(50),
      feeMethod: z.enum(["gross_up", "on_top"]),
      feeConfirmed: bool.default(false),
      usdPerGbp: z.coerce.number().min(0.5).max(3),
      maxDiscountPct: z.coerce.number().min(0).max(50),
      jointApprovalCount: z.coerce.number().int().min(0).max(100),
      partnerName: str(100).min(1),
      coBrandName: str(100).default(""),
      bookCallUrl: z.union([z.literal(""), z.string().trim().url()]).default(""),
      replyEmail: z.union([z.literal(""), z.string().trim().email()]).default(""),
    },
    fd,
  );
  const before = await getSettings();
  await db
    .update(schema.settings)
    .set({
      ...v,
      feeStandardPct: String(v.feeStandardPct),
      feeHigherPct: String(v.feeHigherPct),
      usdPerGbp: String(v.usdPerGbp),
      maxDiscountPct: String(v.maxDiscountPct),
      updatedAt: new Date(),
      updatedBy: me.id,
    })
    .where(eq(schema.settings.id, 1));
  const feeChanged =
    Number(before.feeStandardPct) !== v.feeStandardPct ||
    Number(before.feeHigherPct) !== v.feeHigherPct ||
    before.feeMethod !== v.feeMethod ||
    before.feeConfirmed !== v.feeConfirmed;
  if (feeChanged) {
    await notify({
      kind: "fee_settings",
      label: `changed the fee settings to ${v.feeStandardPct}% and ${v.feeHigherPct}% (${v.feeMethod === "gross_up" ? "built into the client price" : "added on top"})`,
      actor: me,
      path: "/settings",
      tagOther: true,
    });
  }
  revalidatePath("/settings");
}

// ---------- Case studies ----------

export async function saveCaseStudy(fd: FormData) {
  await requireMember();
  const id = fd.get("id") ? z.string().uuid().parse(fd.get("id")) : null;
  const v = form(
    {
      title: str(200).min(1),
      client: str(200).min(1),
      summary: str(3000).default(""),
      imageUrl: z.union([z.literal(""), z.string().trim().url()]).default(""),
      linkUrl: z.union([z.literal(""), z.string().trim().url()]).default(""),
      tags: str(500).default(""),
      visibility: z.enum(["proposal_only", "public"]),
      credit: str(200).default(""),
      ready: bool.default(false),
      stats: str(3000).default(""),
    },
    fd,
  );
  // Stats are typed one per line as "Label | Value | verified".
  const stats = v.stats
    .split("\n")
    .map((l) => l.split("|").map((p) => p.trim()))
    .filter((p) => p[0] && p[1])
    .map((p) => ({ label: p[0], value: p[1], verified: /^(verified|yes|y|true)$/i.test(p[2] ?? "") }));
  const values = {
    ...v,
    tags: v.tags
      .split(",")
      .map((t) => t.trim())
      .filter(Boolean),
    stats,
    updatedAt: new Date(),
  };
  if (id) await db.update(schema.caseStudies).set(values).where(eq(schema.caseStudies.id, id));
  else await db.insert(schema.caseStudies).values(values);
  revalidatePath("/library");
}

// ---------- Proposals ----------

function newSlug() {
  return randomBytes(9).toString("base64url");
}

async function proposalLead(proposalId: string) {
  const [row] = await db
    .select({ p: schema.proposals, l: schema.leads })
    .from(schema.proposals)
    .innerJoin(schema.leads, eq(schema.proposals.leadId, schema.leads.id))
    .where(eq(schema.proposals.id, proposalId));
  if (!row) throw new Error("Proposal not found");
  return row;
}

function assertEditable(status: string) {
  if (!["draft", "in_review", "approved"].includes(status)) {
    throw new Error("This proposal has gone out. Withdraw it or start a new version to change it.");
  }
}

/** Any edit after approval sends it back to draft, so nobody approves one version and publishes another. */
async function touch(proposalId: string) {
  await db
    .update(schema.proposals)
    .set({ updatedAt: new Date(), status: "draft", studioApprovedAt: null, partnerApprovedAt: null })
    .where(eq(schema.proposals.id, proposalId));
}

export async function createProposal(fd: FormData) {
  const me = await requireMember();
  const leadId = z.string().uuid().parse(fd.get("leadId"));
  const fromId = fd.get("fromId") ? z.string().uuid().parse(fd.get("fromId")) : null;
  const [lead] = await db.select().from(schema.leads).where(eq(schema.leads.id, leadId));
  const validUntil = new Date(Date.now() + 30 * 864e5);

  let proposalId: string;
  if (fromId) {
    const src = await getProposal(fromId);
    if (!src) throw new Error("Proposal not found");
    const [p] = await db
      .insert(schema.proposals)
      .values({
        leadId,
        slug: newSlug(),
        title: src.proposal.title,
        intro: src.proposal.intro,
        sections: src.proposal.sections,
        timeline: src.proposal.timeline,
        discountPct: src.proposal.discountPct,
        validUntil,
        createdBy: me.id,
      })
      .returning();
    proposalId = p.id;
    if (src.items.length)
      await db.insert(schema.proposalItems).values(
        // eslint-disable-next-line @typescript-eslint/no-unused-vars
        src.items.map(({ id: _id, proposalId: _p, ...rest }) => ({ ...rest, proposalId })),
      );
    if (src.caseStudies.length)
      await db
        .insert(schema.proposalCaseStudies)
        .values(src.caseStudies.map((c, i) => ({ proposalId, caseStudyId: c.id, sort: i })));
  } else {
    const [p] = await db
      .insert(schema.proposals)
      .values({
        leadId,
        slug: newSlug(),
        title: `Proposal for ${lead.company}`,
        sections: [
          { heading: "Where you are now", body: "" },
          { heading: "What we'll do", body: "" },
          { heading: "What you get", body: "" },
        ],
        timeline: [],
        validUntil,
        createdBy: me.id,
      })
      .returning();
    proposalId = p.id;
  }
  await db
    .update(schema.leads)
    .set({ status: "drafting", updatedAt: new Date() })
    .where(and(eq(schema.leads.id, leadId), eq(schema.leads.status, "new")));
  await notify({
    kind: "proposal_created",
    label: `started a proposal for ${lead.company}`,
    actor: me,
    leadId,
    proposalId,
    path: `/proposals/${proposalId}`,
  });
  redirect(`/proposals/${proposalId}`);
}

export async function saveProposal(fd: FormData) {
  await requireMember();
  const s = await getSettings();
  const v = form(
    {
      id: z.string().uuid(),
      title: str(200).min(1),
      intro: str(5000).default(""),
      sections: z.string().default("[]"),
      timeline: z.string().default("[]"),
      discountPct: z.coerce.number().min(0).max(Number(s.maxDiscountPct)),
      validUntil: z.string().default(""),
    },
    fd,
  );
  const sections = z
    .array(z.object({ heading: str(200), body: str(10000) }))
    .parse(JSON.parse(v.sections))
    .filter((x) => x.heading || x.body);
  const timeline = z
    .array(z.object({ label: str(200), weeks: z.coerce.number().min(0).max(52) }))
    .parse(JSON.parse(v.timeline))
    .filter((x) => x.label);
  const { p } = await proposalLead(v.id);
  assertEditable(p.status);
  await db
    .update(schema.proposals)
    .set({
      title: v.title,
      intro: v.intro,
      sections,
      timeline,
      discountPct: String(v.discountPct),
      validUntil: v.validUntil ? new Date(v.validUntil) : null,
    })
    .where(eq(schema.proposals.id, v.id));
  await touch(v.id);
  revalidatePath(`/proposals/${v.id}`);
}

export async function addItem(fd: FormData) {
  await requireMember();
  const v = form({ proposalId: z.string().uuid(), serviceId: z.string().uuid() }, fd);
  const { p } = await proposalLead(v.proposalId);
  assertEditable(p.status);
  const [svc] = await db.select().from(schema.services).where(eq(schema.services.id, v.serviceId));
  const [{ m }] = await db
    .select({ m: max(schema.proposalItems.sort) })
    .from(schema.proposalItems)
    .where(eq(schema.proposalItems.proposalId, v.proposalId));
  await db.insert(schema.proposalItems).values({
    proposalId: v.proposalId,
    serviceId: svc.id,
    name: svc.name,
    description: svc.description,
    deliveredBy: svc.deliveredBy,
    ownerRole: svc.ownerRole,
    unit: svc.unit,
    basePriceUsd: svc.basePriceUsd,
    feeApplies: svc.feeApplies,
    quantity: 1,
    sort: (m ?? 0) + 1,
  });
  await touch(v.proposalId);
  revalidatePath(`/proposals/${v.proposalId}`);
}

export async function updateItem(fd: FormData) {
  await requireMember();
  const v = form(
    {
      id: z.string().uuid(),
      proposalId: z.string().uuid(),
      name: str(200).min(1),
      description: str(2000).default(""),
      quantity: z.coerce.number().int().min(1).max(500),
      basePriceUsd: int,
      optional: bool.default(false),
    },
    fd,
  );
  const { p } = await proposalLead(v.proposalId);
  assertEditable(p.status);
  const { id, proposalId, ...rest } = v;
  await db
    .update(schema.proposalItems)
    .set(rest)
    .where(and(eq(schema.proposalItems.id, id), eq(schema.proposalItems.proposalId, proposalId)));
  await touch(proposalId);
  revalidatePath(`/proposals/${proposalId}`);
}

/** Removes a line from a draft. The proposal is the tool's own working data, not client work. */
export async function removeItem(fd: FormData) {
  await requireMember();
  const v = form({ id: z.string().uuid(), proposalId: z.string().uuid() }, fd);
  const { p } = await proposalLead(v.proposalId);
  assertEditable(p.status);
  await db
    .delete(schema.proposalItems)
    .where(and(eq(schema.proposalItems.id, v.id), eq(schema.proposalItems.proposalId, v.proposalId)));
  await touch(v.proposalId);
  revalidatePath(`/proposals/${v.proposalId}`);
}

export async function setCaseStudies(fd: FormData) {
  await requireMember();
  const proposalId = z.string().uuid().parse(fd.get("proposalId"));
  const ids = z.array(z.string().uuid()).max(6).parse(fd.getAll("caseStudyId"));
  const { p } = await proposalLead(proposalId);
  assertEditable(p.status);
  await db.delete(schema.proposalCaseStudies).where(eq(schema.proposalCaseStudies.proposalId, proposalId));
  if (ids.length)
    await db
      .insert(schema.proposalCaseStudies)
      .values(ids.map((caseStudyId, sort) => ({ proposalId, caseStudyId, sort })));
  await touch(proposalId);
  revalidatePath(`/proposals/${proposalId}`);
}

export async function requestReview(fd: FormData) {
  const me = await requireMember();
  const id = z.string().uuid().parse(fd.get("id"));
  const { full, problems } = await checks(id);
  if (problems.length) throw new Error(problems.join(" "));
  assertEditable(full.proposal.status);
  await db.update(schema.proposals).set({ status: "in_review" }).where(eq(schema.proposals.id, id));
  await db.update(schema.leads).set({ status: "in_review", updatedAt: new Date() }).where(eq(schema.leads.id, full.lead.id));
  await notify({
    kind: "review_requested",
    label: `asked for a review of the ${full.lead.company} proposal`,
    actor: me,
    leadId: full.lead.id,
    proposalId: id,
    path: `/proposals/${id}`,
    tagOther: true,
  });
  revalidatePath(`/proposals/${id}`);
}

export async function approveProposal(fd: FormData) {
  const me = await requireMember();
  const id = z.string().uuid().parse(fd.get("id"));
  const { full, problems } = await checks(id);
  if (problems.length) throw new Error(problems.join(" "));
  if (!["in_review", "draft", "approved"].includes(full.proposal.status)) throw new Error("Can't approve now");
  const field = me.role === "studio" ? "studioApprovedAt" : "partnerApprovedAt";
  const studio = me.role === "studio" ? new Date() : full.proposal.studioApprovedAt;
  const partner = me.role === "partner" ? new Date() : full.proposal.partnerApprovedAt;
  const s = await getSettings();
  const needsBoth = (await publishedCount()) < s.jointApprovalCount;
  const done = needsBoth ? Boolean(studio && partner) : Boolean(studio || partner);
  await db
    .update(schema.proposals)
    .set({ [field]: new Date(), status: done ? "approved" : "in_review" })
    .where(eq(schema.proposals.id, id));
  await db
    .update(schema.leads)
    .set({ status: "in_review", updatedAt: new Date() })
    .where(and(eq(schema.leads.id, full.lead.id), eq(schema.leads.status, "drafting")));
  await notify({
    kind: "proposal_approved",
    label: `approved the ${full.lead.company} proposal${done ? ". It's ready to publish" : ""}`,
    actor: me,
    leadId: full.lead.id,
    proposalId: id,
    path: `/proposals/${id}`,
    tagOther: true,
  });
  revalidatePath(`/proposals/${id}`);
}

/** Makes the client link live. It sends nothing: one of you shares the link yourselves. */
export async function publishProposal(fd: FormData) {
  const me = await requireMember();
  const id = z.string().uuid().parse(fd.get("id"));
  const { full, problems } = await checks(id);
  if (problems.length) throw new Error(problems.join(" "));
  if (full.proposal.status !== "approved") throw new Error("It needs approving first.");
  await db
    .update(schema.proposals)
    .set({ status: "published", publishedAt: new Date() })
    .where(eq(schema.proposals.id, id));
  await db.update(schema.leads).set({ status: "sent", updatedAt: new Date() }).where(eq(schema.leads.id, full.lead.id));
  await notify({
    kind: "proposal_published",
    label: `published the ${full.lead.company} proposal. The link is live`,
    actor: me,
    leadId: full.lead.id,
    proposalId: id,
    path: `/proposals/${id}`,
  });
  revalidatePath(`/proposals/${id}`);
}

export async function withdrawProposal(fd: FormData) {
  const me = await requireMember();
  const id = z.string().uuid().parse(fd.get("id"));
  const { p, l } = await proposalLead(id);
  if (p.status === "accepted") throw new Error("Already accepted");
  await db.update(schema.proposals).set({ status: "withdrawn" }).where(eq(schema.proposals.id, id));
  await notify({
    kind: "proposal_withdrawn",
    label: `took the ${l.company} proposal link offline`,
    actor: me,
    leadId: l.id,
    proposalId: id,
    path: `/proposals/${id}`,
  });
  revalidatePath(`/proposals/${id}`);
}

// ---------- Client page ----------

export type AcceptState = { ok?: boolean; error?: string };

export async function acceptProposal(_: AcceptState, fd: FormData): Promise<AcceptState> {
  const parsed = z
    .object({
      slug: z.string().min(6).max(40),
      name: z.string().trim().min(1, "Add your name").max(200),
      message: z.string().trim().max(3000).default(""),
    })
    .safeParse({ slug: fd.get("slug"), name: fd.get("name"), message: fd.get("message") ?? "" });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Check the form" };
  const picked = fd.getAll("item").map(String);
  const [p] = await db.select().from(schema.proposals).where(eq(schema.proposals.slug, parsed.data.slug));
  if (!p || p.status !== "published") return { error: "This proposal isn't open any more." };
  if (p.validUntil && p.validUntil < new Date()) return { error: "This proposal has expired. Get in touch and we'll refresh it." };
  const items = await db.select().from(schema.proposalItems).where(eq(schema.proposalItems.proposalId, p.id));
  const optionalIds = new Set(items.filter((i) => i.optional).map((i) => i.id));
  const chosen = [...items.filter((i) => !i.optional).map((i) => i.id), ...picked.filter((x) => optionalIds.has(x))];
  await db
    .update(schema.proposals)
    .set({
      status: "accepted",
      acceptedAt: new Date(),
      acceptedName: parsed.data.name,
      acceptedMessage: parsed.data.message,
      acceptedItemIds: chosen,
    })
    .where(eq(schema.proposals.id, p.id));
  const [lead] = await db
    .update(schema.leads)
    .set({ status: "accepted", updatedAt: new Date() })
    .where(eq(schema.leads.id, p.leadId))
    .returning();
  await notify({
    kind: "proposal_accepted",
    label: `said they'd like to go ahead with the ${lead.company} proposal`,
    actor: null as Member | null,
    leadId: lead.id,
    proposalId: p.id,
    path: `/proposals/${p.id}`,
    tagOther: false,
  });
  revalidatePath(`/p/${parsed.data.slug}`);
  return { ok: true };
}
