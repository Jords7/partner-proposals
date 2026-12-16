import "server-only";
import { getProposal, getSettings } from "@/lib/data";
import { feePctFor, priceLines, type FeeMethod } from "@/lib/pricing";
import { day } from "@/lib/labels";
import type { ClientProposalProps } from "@/components/client-proposal";

const UNIT_CLIENT: Record<string, string> = { fixed: "", per_page: "pages", per_day: "days", per_item: "" };

/** Builds what the client page needs. Base prices, the fee and internal notes never leave the server. */
export async function clientView(full: NonNullable<Awaited<ReturnType<typeof getProposal>>>, preview: boolean): Promise<ClientProposalProps> {
  const s = await getSettings();
  const { proposal: p, lead, items, caseStudies } = full;
  const fee = { feePct: feePctFor(lead.feeTier, s), method: s.feeMethod as FeeMethod };
  const discount = Number(p.discountPct);
  const priced = priceLines(items, fee, discount, new Set(items.map((i) => i.id)));
  const coBrand = lead.branding === "co_branded" && s.coBrandName ? s.coBrandName : null;
  const expired = Boolean(p.validUntil && new Date(p.validUntil) < new Date());
  return {
    slug: p.slug,
    preview,
    brand: s.partnerName,
    coBrand,
    company: lead.company,
    title: p.title,
    intro: p.intro,
    sections: p.sections,
    timeline: p.timeline,
    items: items.map((i) => {
      const l = priced.lines.find((x) => x.id === i.id)!;
      return {
        id: i.id,
        name: i.name,
        description: i.description,
        quantity: i.quantity,
        unitLabel: UNIT_CLIENT[i.unit] ?? "",
        optional: i.optional,
        priceUsd: l.clientAfterDiscountUsd,
        listPriceUsd: l.clientUsd,
      };
    }),
    discountPct: discount,
    validUntil: p.validUntil ? day(p.validUntil) : null,
    cases: caseStudies.map((c) => ({
      id: c.id,
      title: c.title,
      client: c.client,
      summary: c.summary,
      imageUrl: c.imageUrl,
      linkUrl: c.linkUrl,
      stats: c.stats.filter((x) => x.verified).map(({ label, value }) => ({ label, value })),
    })),
    bookCallUrl: s.bookCallUrl,
    replyEmail: s.replyEmail,
    accepted: p.acceptedAt ? { name: p.acceptedName ?? "", at: day(p.acceptedAt) } : null,
    closed: !preview && (p.status !== "published" || expired) && p.status !== "accepted",
  };
}
