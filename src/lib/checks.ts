import "server-only";
import { getProposal, getSettings } from "@/lib/data";
import { whiteLabelProblems } from "@/lib/white-label";

/** Everything a client can read on the page, for the white label check. */
async function clientVisibleText(proposalId: string) {
  const full = await getProposal(proposalId);
  if (!full) throw new Error("Proposal not found");
  const s = await getSettings();
  const texts = [
    full.proposal.title,
    full.proposal.intro,
    ...full.proposal.sections.flatMap((x) => [x.heading, x.body]),
    ...full.proposal.timeline.map((t) => t.label),
    ...full.items.flatMap((i) => [i.name, i.description]),
    ...full.caseStudies.flatMap((c) => [
      c.title,
      c.client,
      c.summary,
      c.linkUrl,
      c.imageUrl,
      ...c.stats.flatMap((x) => [x.label, x.value]),
    ]),
    s.partnerName,
    s.bookCallUrl,
    s.replyEmail,
  ];
  return { full, texts };
}

export async function checks(proposalId: string) {
  const { full, texts } = await clientVisibleText(proposalId);
  const problems: string[] = [];
  const words = whiteLabelProblems(texts, full.lead.branding);
  if (words.length) problems.push(`Remove ${words.map((w) => `"${w}"`).join(", ")} from the page.`);
  if (!full.items.filter((i) => !i.optional).length) problems.push("Add at least one line that isn't optional.");
  if (full.items.some((i) => i.basePriceUsd <= 0)) problems.push("A line has no price.");
  if (full.caseStudies.some((c) => !c.ready)) problems.push("A picked case study isn't marked ready.");
  if (full.caseStudies.some((c) => c.stats.some((x) => !x.verified)))
    problems.push("A picked case study shows a stat that isn't verified.");
  if (full.lead.feeTier === "higher" && !full.lead.feeAgreed)
    problems.push("The 20% fee isn't marked as agreed on the lead.");
  return { full, problems };
}

