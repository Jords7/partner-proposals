import {
  pgTable,
  uuid,
  text,
  integer,
  boolean,
  timestamp,
  jsonb,
  numeric,
  pgEnum,
  index,
  uniqueIndex,
  primaryKey,
} from "drizzle-orm/pg-core";

export const memberRole = pgEnum("member_role", ["studio", "partner"]);
export const leadStatus = pgEnum("lead_status", [
  "new",
  "scoping",
  "drafting",
  "in_review",
  "sent",
  "accepted",
  "on_hold",
  "lost",
]);
export const branding = pgEnum("branding", ["partner", "co_branded"]);
export const feeTier = pgEnum("fee_tier", ["standard", "higher"]);
export const priceUnit = pgEnum("price_unit", ["fixed", "per_page", "per_day", "per_item"]);
export const proposalStatus = pgEnum("proposal_status", [
  "draft",
  "in_review",
  "approved",
  "published",
  "accepted",
  "withdrawn",
]);
export const visibility = pgEnum("visibility", ["proposal_only", "public"]);
export const noteKind = pgEnum("note_kind", ["note", "question"]);

/** The two people who can sign in. Email must match the magic link sign in. */
export const members = pgTable("members", {
  id: uuid("id").primaryKey().defaultRandom(),
  email: text("email").notNull().unique(),
  name: text("name").notNull(),
  role: memberRole("role").notNull(),
  slackUserId: text("slack_user_id"),
  passwordHash: text("password_hash"),
  inviteTokenHash: text("invite_token_hash"),
  inviteExpiresAt: timestamp("invite_expires_at", { withTimezone: true }),
  failedLogins: integer("failed_logins").notNull().default(0),
  lockedUntil: timestamp("locked_until", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

/** Signed in sessions. The cookie holds a random token; only its hash is stored. */
export const sessions = pgTable("sessions", {
  tokenHash: text("token_hash").primaryKey(),
  memberId: uuid("member_id")
    .notNull()
    .references(() => members.id),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

/**
 * One row. The fee lives here as its own setting so it can change without touching prices.
 * feeMethod "gross_up": client price = base / (1 - fee). "on_top": client price = base * (1 + fee).
 */
export const settings = pgTable("settings", {
  id: integer("id").primaryKey().default(1),
  feeStandardPct: numeric("fee_standard_pct", { precision: 5, scale: 2 }).notNull().default("15"),
  feeHigherPct: numeric("fee_higher_pct", { precision: 5, scale: 2 }).notNull().default("20"),
  feeMethod: text("fee_method").notNull().default("gross_up"),
  feeConfirmed: boolean("fee_confirmed").notNull().default(false),
  usdPerGbp: numeric("usd_per_gbp", { precision: 6, scale: 4 }).notNull().default("1.34"),
  maxDiscountPct: numeric("max_discount_pct", { precision: 5, scale: 2 }).notNull().default("10"),
  jointApprovalCount: integer("joint_approval_count").notNull().default(10),
  partnerName: text("partner_name").notNull().default("Secret Sauce"),
  coBrandName: text("co_brand_name").notNull().default(""),
  bookCallUrl: text("book_call_url").notNull().default(""),
  replyEmail: text("reply_email").notNull().default(""),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  updatedBy: uuid("updated_by").references(() => members.id),
});

/** Rate card. basePriceUsd is what the person delivering it is paid, in whole dollars. */
export const services = pgTable("services", {
  id: uuid("id").primaryKey().defaultRandom(),
  group: text("group").notNull(),
  name: text("name").notNull(),
  description: text("description").notNull().default(""),
  deliveredBy: text("delivered_by").notNull(),
  ownerRole: memberRole("owner_role").notNull(),
  unit: priceUnit("unit").notNull().default("fixed"),
  basePriceUsd: integer("base_price_usd").notNull().default(0),
  feeApplies: boolean("fee_applies").notNull().default(true),
  durationWeeks: numeric("duration_weeks", { precision: 4, scale: 1 }),
  priceAgreed: boolean("price_agreed").notNull().default(false),
  active: boolean("active").notNull().default(true),
  sort: integer("sort").notNull().default(0),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const rateCardChanges = pgTable("rate_card_changes", {
  id: uuid("id").primaryKey().defaultRandom(),
  serviceId: uuid("service_id").references(() => services.id),
  memberId: uuid("member_id").references(() => members.id),
  field: text("field").notNull(),
  oldValue: text("old_value"),
  newValue: text("new_value"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const leads = pgTable(
  "leads",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    company: text("company").notNull(),
    contactName: text("contact_name").notNull().default(""),
    contactEmail: text("contact_email").notNull().default(""),
    website: text("website").notNull().default(""),
    source: text("source").notNull().default(""),
    summary: text("summary").notNull().default(""),
    status: leadStatus("status").notNull().default("new"),
    branding: branding("branding").notNull().default("partner"),
    feeTier: feeTier("fee_tier").notNull().default("standard"),
    feeReason: text("fee_reason").notNull().default(""),
    feeAgreed: boolean("fee_agreed").notNull().default(false),
    createdBy: uuid("created_by").references(() => members.id),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("leads_status_idx").on(t.status)],
);

export const notes = pgTable(
  "notes",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    leadId: uuid("lead_id")
      .notNull()
      .references(() => leads.id),
    memberId: uuid("member_id").references(() => members.id),
    kind: noteKind("kind").notNull().default("note"),
    body: text("body").notNull(),
    resolved: boolean("resolved").notNull().default(false),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("notes_lead_idx").on(t.leadId)],
);

export type ProposalSection = { heading: string; body: string };
export type TimelineStep = { label: string; weeks: number };

export const proposals = pgTable(
  "proposals",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    leadId: uuid("lead_id")
      .notNull()
      .references(() => leads.id),
    slug: text("slug").notNull(),
    title: text("title").notNull(),
    intro: text("intro").notNull().default(""),
    sections: jsonb("sections").$type<ProposalSection[]>().notNull().default([]),
    timeline: jsonb("timeline").$type<TimelineStep[]>().notNull().default([]),
    discountPct: numeric("discount_pct", { precision: 5, scale: 2 }).notNull().default("0"),
    validUntil: timestamp("valid_until", { withTimezone: true }),
    status: proposalStatus("status").notNull().default("draft"),
    studioApprovedAt: timestamp("studio_approved_at", { withTimezone: true }),
    partnerApprovedAt: timestamp("partner_approved_at", { withTimezone: true }),
    publishedAt: timestamp("published_at", { withTimezone: true }),
    acceptedAt: timestamp("accepted_at", { withTimezone: true }),
    acceptedName: text("accepted_name"),
    acceptedMessage: text("accepted_message"),
    acceptedItemIds: jsonb("accepted_item_ids").$type<string[]>(),
    createdBy: uuid("created_by").references(() => members.id),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex("proposals_slug_idx").on(t.slug), index("proposals_lead_idx").on(t.leadId)],
);

/** A snapshot of a rate card line, so later price changes never alter a sent proposal. */
export const proposalItems = pgTable(
  "proposal_items",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    proposalId: uuid("proposal_id")
      .notNull()
      .references(() => proposals.id),
    serviceId: uuid("service_id").references(() => services.id),
    name: text("name").notNull(),
    description: text("description").notNull().default(""),
    deliveredBy: text("delivered_by").notNull(),
    ownerRole: memberRole("owner_role").notNull(),
    unit: priceUnit("unit").notNull(),
    quantity: integer("quantity").notNull().default(1),
    basePriceUsd: integer("base_price_usd").notNull(),
    feeApplies: boolean("fee_applies").notNull(),
    optional: boolean("optional").notNull().default(false),
    sort: integer("sort").notNull().default(0),
  },
  (t) => [index("items_proposal_idx").on(t.proposalId)],
);

export type CaseStat = { label: string; value: string; verified: boolean };

export const caseStudies = pgTable("case_studies", {
  id: uuid("id").primaryKey().defaultRandom(),
  title: text("title").notNull(),
  client: text("client").notNull(),
  summary: text("summary").notNull().default(""),
  stats: jsonb("stats").$type<CaseStat[]>().notNull().default([]),
  imageUrl: text("image_url").notNull().default(""),
  linkUrl: text("link_url").notNull().default(""),
  tags: jsonb("tags").$type<string[]>().notNull().default([]),
  visibility: visibility("visibility").notNull().default("proposal_only"),
  /** Internal only. Never rendered on a client page. */
  credit: text("credit").notNull().default(""),
  ready: boolean("ready").notNull().default(false),
  sort: integer("sort").notNull().default(0),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const proposalCaseStudies = pgTable(
  "proposal_case_studies",
  {
    proposalId: uuid("proposal_id")
      .notNull()
      .references(() => proposals.id),
    caseStudyId: uuid("case_study_id")
      .notNull()
      .references(() => caseStudies.id),
    sort: integer("sort").notNull().default(0),
  },
  (t) => [primaryKey({ columns: [t.proposalId, t.caseStudyId] })],
);

/** Everything that happened, for the feed and Slack. Holds IDs and short labels, never message bodies. */
export const activity = pgTable(
  "activity",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    leadId: uuid("lead_id").references(() => leads.id),
    proposalId: uuid("proposal_id").references(() => proposals.id),
    memberId: uuid("member_id").references(() => members.id),
    kind: text("kind").notNull(),
    label: text("label").notNull(),
    slackSent: boolean("slack_sent").notNull().default(false),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("activity_lead_idx").on(t.leadId), index("activity_created_idx").on(t.createdAt)],
);

/** Client page views, one row per visit. No IP or user agent kept. */
export const proposalViews = pgTable("proposal_views", {
  id: uuid("id").primaryKey().defaultRandom(),
  proposalId: uuid("proposal_id")
    .notNull()
    .references(() => proposals.id),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export type Member = typeof members.$inferSelect;
export type Settings = typeof settings.$inferSelect;
export type Service = typeof services.$inferSelect;
export type Lead = typeof leads.$inferSelect;
export type Note = typeof notes.$inferSelect;
export type Proposal = typeof proposals.$inferSelect;
export type ProposalItem = typeof proposalItems.$inferSelect;
export type CaseStudy = typeof caseStudies.$inferSelect;
