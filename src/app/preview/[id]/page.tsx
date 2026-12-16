import { notFound } from "next/navigation";
import { getProposal } from "@/lib/data";
import { requireMember } from "@/lib/auth/session";
import { clientView } from "@/lib/client-view";
import { ClientProposal } from "@/components/client-proposal";

export default async function Preview({ params }: PageProps<"/preview/[id]">) {
  await requireMember();
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const full = await getProposal(id);
  if (!full) notFound();
  return <ClientProposal {...await clientView(full, true)} />;
}
