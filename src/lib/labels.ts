export const STATUS_ORDER = ["new", "scoping", "drafting", "in_review", "sent", "accepted", "on_hold", "lost"] as const;
export type LeadStatus = (typeof STATUS_ORDER)[number];

export const STATUS_LABEL: Record<LeadStatus, string> = {
  new: "New",
  scoping: "Scoping",
  drafting: "Drafting",
  in_review: "In review",
  sent: "Sent",
  accepted: "Accepted",
  on_hold: "On hold",
  lost: "Lost",
};

export const PROPOSAL_LABEL: Record<string, string> = {
  draft: "Draft",
  in_review: "In review",
  approved: "Approved",
  published: "Live",
  accepted: "Accepted",
  withdrawn: "Offline",
};

export const UNIT_LABEL: Record<string, string> = {
  fixed: "Fixed",
  per_page: "Per page",
  per_day: "Per day",
  per_item: "Per item",
};

/** Weston's three reasons for 20% (12 Dec 2026). */
export const HIGHER_FEE_REASONS = [
  "A client relationship Weston built",
  "More effort from Weston on this one",
  "Weston's relationship matters to winning or keeping the work",
];

export function when(d: Date | string | null | undefined) {
  if (!d) return "";
  return new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }).format(new Date(d));
}

export function day(d: Date | string | null | undefined) {
  if (!d) return "";
  return new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long", year: "numeric" }).format(new Date(d));
}
