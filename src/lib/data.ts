import "server-only";
import { and, asc, desc, eq, inArray, isNotNull, sql } from "drizzle-orm";
import { db, schema } from "@/lib/db";
import type { Settings } from "@/lib/db/schema";

export async function getSettings(): Promise<Settings> {
  const [s] = await db.select().from(schema.settings).where(eq(schema.settings.id, 1));
  if (s) return s;
  const [created] = await db.insert(schema.settings).values({ id: 1 }).onConflictDoNothing().returning();
  if (created) return created;
  const [again] = await db.select().from(schema.settings).where(eq(schema.settings.id, 1));
  return again;
}

export async function listMembers() {
  return db.select().from(schema.members).orderBy(asc(schema.members.role));
}

export async function listLeads() {
  const leads = await db.select().from(schema.leads).orderBy(desc(schema.leads.updatedAt));
  const openQuestions = await db
    .select({ leadId: schema.notes.leadId, n: sql<number>`count(*)::int` })
    .from(schema.notes)
    .where(and(eq(schema.notes.kind, "question"), eq(schema.notes.resolved, false)))
    .groupBy(schema.notes.leadId);
  const qMap = new Map(openQuestions.map((q) => [q.leadId, q.n]));
  return leads.map((l) => ({ ...l, openQuestions: qMap.get(l.id) ?? 0 }));
}

export async function getLead(id: string) {
  const [lead] = await db.select().from(schema.leads).where(eq(schema.leads.id, id));
  if (!lead) return null;
  const notes = await db
    .select({ note: schema.notes, author: schema.members.name })
    .from(schema.notes)
    .leftJoin(schema.members, eq(schema.notes.memberId, schema.members.id))
    .where(eq(schema.notes.leadId, id))
    .orderBy(asc(schema.notes.createdAt));
  const proposals = await db
    .select()
    .from(schema.proposals)
    .where(eq(schema.proposals.leadId, id))
    .orderBy(desc(schema.proposals.createdAt));
  const activity = await db
    .select({ a: schema.activity, who: schema.members.name })
    .from(schema.activity)
    .leftJoin(schema.members, eq(schema.activity.memberId, schema.members.id))
    .where(eq(schema.activity.leadId, id))
    .orderBy(desc(schema.activity.createdAt))
    .limit(30);
  return { lead, notes, proposals, activity };
}

export async function listServices(includeInactive = true) {
  const q = db.select().from(schema.services);
  const rows = includeInactive ? await q : await q.where(eq(schema.services.active, true));
  return rows.sort((a, b) => a.group.localeCompare(b.group) || a.sort - b.sort || a.name.localeCompare(b.name));
}

export async function listRateCardChanges(limit = 20) {
  return db
    .select({ c: schema.rateCardChanges, who: schema.members.name, service: schema.services.name })
    .from(schema.rateCardChanges)
    .leftJoin(schema.members, eq(schema.rateCardChanges.memberId, schema.members.id))
    .leftJoin(schema.services, eq(schema.rateCardChanges.serviceId, schema.services.id))
    .orderBy(desc(schema.rateCardChanges.createdAt))
    .limit(limit);
}

export async function listCaseStudies() {
  return db.select().from(schema.caseStudies).orderBy(asc(schema.caseStudies.sort), asc(schema.caseStudies.title));
}

export async function getProposal(id: string) {
  const [proposal] = await db.select().from(schema.proposals).where(eq(schema.proposals.id, id));
  if (!proposal) return null;
  return loadProposalParts(proposal);
}

export async function getProposalBySlug(slug: string) {
  const [proposal] = await db.select().from(schema.proposals).where(eq(schema.proposals.slug, slug));
  if (!proposal) return null;
  return loadProposalParts(proposal);
}

async function loadProposalParts(proposal: typeof schema.proposals.$inferSelect) {
  const [lead] = await db.select().from(schema.leads).where(eq(schema.leads.id, proposal.leadId));
  const items = await db
    .select()
    .from(schema.proposalItems)
    .where(eq(schema.proposalItems.proposalId, proposal.id))
    .orderBy(asc(schema.proposalItems.sort), asc(schema.proposalItems.name));
  const links = await db
    .select()
    .from(schema.proposalCaseStudies)
    .where(eq(schema.proposalCaseStudies.proposalId, proposal.id))
    .orderBy(asc(schema.proposalCaseStudies.sort));
  const ids = links.map((l) => l.caseStudyId);
  const studies = ids.length
    ? await db.select().from(schema.caseStudies).where(inArray(schema.caseStudies.id, ids))
    : [];
  const caseStudies = ids.map((id) => studies.find((s) => s.id === id)!).filter(Boolean);
  const [views] = await db
    .select({ n: sql<number>`count(*)::int`, last: sql<Date | null>`max(${schema.proposalViews.createdAt})` })
    .from(schema.proposalViews)
    .where(eq(schema.proposalViews.proposalId, proposal.id));
  return { proposal, lead, items, caseStudies, views: views ?? { n: 0, last: null } };
}

/** How many proposals have gone out. The first N need both people to approve. */
export async function publishedCount() {
  const [r] = await db
    .select({ n: sql<number>`count(*)::int` })
    .from(schema.proposals)
    .where(isNotNull(schema.proposals.publishedAt));
  return r?.n ?? 0;
}

export async function recentActivity(limit = 15) {
  return db
    .select({ a: schema.activity, who: schema.members.name, company: schema.leads.company })
    .from(schema.activity)
    .leftJoin(schema.members, eq(schema.activity.memberId, schema.members.id))
    .leftJoin(schema.leads, eq(schema.activity.leadId, schema.leads.id))
    .orderBy(desc(schema.activity.createdAt))
    .limit(limit);
}
