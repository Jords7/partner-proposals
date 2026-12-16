import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { db, schema } from "@/lib/db";
import { getProposalBySlug, getSettings } from "@/lib/data";
import { getMember } from "@/lib/auth/session";
import { clientView } from "@/lib/client-view";
import { ClientProposal } from "@/components/client-proposal";

export async function generateMetadata({ params }: PageProps<"/p/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const s = await getSettings();
  const full = /^[A-Za-z0-9_-]{6,40}$/.test(slug) ? await getProposalBySlug(slug) : null;
  return {
    title: full ? `${full.proposal.title} · ${s.partnerName}` : s.partnerName,
    robots: { index: false, follow: false },
    openGraph: { title: full?.proposal.title ?? s.partnerName, siteName: s.partnerName },
  };
}

export default async function ClientPage({ params }: PageProps<"/p/[slug]">) {
  const { slug } = await params;
  if (!/^[A-Za-z0-9_-]{6,40}$/.test(slug)) notFound();
  const full = await getProposalBySlug(slug);
  if (!full || !["published", "accepted", "withdrawn"].includes(full.proposal.status)) notFound();
  if (full.proposal.status === "published" && !(await getMember())) {
    await db.insert(schema.proposalViews).values({ proposalId: full.proposal.id });
  }
  return <ClientProposal {...await clientView(full, false)} />;
}
