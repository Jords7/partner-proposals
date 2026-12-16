import Link from "next/link";
import { notFound } from "next/navigation";
import { getProposal, getSettings, listCaseStudies, listServices, publishedCount } from "@/lib/data";
import { checks } from "@/lib/checks";
import { requireMember } from "@/lib/auth/session";
import {
  addItem,
  approveProposal,
  publishProposal,
  removeItem,
  requestReview,
  saveProposal,
  setCaseStudies,
  updateItem,
  withdrawProposal,
} from "@/app/actions";
import { feePctFor, gbp, priceLines, usd, type FeeMethod } from "@/lib/pricing";
import { PROPOSAL_LABEL, UNIT_LABEL, day, when } from "@/lib/labels";
import { SectionsEditor } from "@/components/sections-editor";
import { CopyLink } from "@/components/copy-link";

export default async function ProposalPage({ params }: PageProps<"/proposals/[id]">) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const me = await requireMember();
  const full = await getProposal(id);
  if (!full) notFound();
  const [s, services, library, { problems }, sentSoFar] = await Promise.all([
    getSettings(),
    listServices(false),
    listCaseStudies(),
    checks(id),
    publishedCount(),
  ]);
  const { proposal: p, lead, items, caseStudies, views } = full;
  const fee = { feePct: feePctFor(lead.feeTier, s), method: s.feeMethod as FeeMethod };
  const lines = items.map((i) => ({ ...i, quantity: i.quantity }));
  const core = priceLines(lines, fee, Number(p.discountPct));
  const all = priceLines(lines, fee, Number(p.discountPct), new Set(items.map((i) => i.id)));
  const rate = Number(s.usdPerGbp);
  const editable = ["draft", "in_review", "approved"].includes(p.status);
  const needsBoth = sentSoFar < s.jointApprovalCount;
  const appUrl = process.env.APP_URL ?? "http://localhost:3000";
  const picked = new Set(caseStudies.map((c) => c.id));
  const groups = [...new Set(services.map((x) => x.group))];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <Link href={`/leads/${lead.id}`} className="text-xs text-muted hover:text-ink">
            {lead.company}
          </Link>
          <h1 className="h1">{p.title}</h1>
          <p className="mt-1 flex flex-wrap items-center gap-2 text-sm text-muted">
            <span className="chip">{PROPOSAL_LABEL[p.status]}</span>
            <span>{lead.branding === "co_branded" ? "Co-branded" : `${s.partnerName} only`}</span>
            <span>·</span>
            <span>
              Fee {fee.feePct}%{lead.feeTier === "higher" && !lead.feeAgreed ? " (not agreed yet)" : ""}
            </span>
          </p>
        </div>
        <Link href={`/preview/${p.id}`} className="btn-ghost" target="_blank">
          Preview client page
        </Link>
      </div>

      <div className="grid gap-6 lg:grid-cols-[1.6fr_1fr]">
        <div className="space-y-6">
          <form action={saveProposal} className="card space-y-4 p-5">
            <input type="hidden" name="id" value={p.id} />
            <div className="flex items-center justify-between">
              <h2 className="h2">Words</h2>
              {editable && <button className="btn btn-sm">Save</button>}
            </div>
            <fieldset disabled={!editable} className="space-y-4">
              <div>
                <label className="label">Title</label>
                <input name="title" defaultValue={p.title} className="input" />
              </div>
              <div>
                <label className="label">Opening line</label>
                <textarea name="intro" defaultValue={p.intro} rows={3} className="input" placeholder="One or two sentences the client reads first." />
              </div>
              <SectionsEditor initial={p.sections} initialTimeline={p.timeline} />
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="label">Discount % (max {Number(s.maxDiscountPct)})</label>
                  <input name="discountPct" type="number" min={0} max={Number(s.maxDiscountPct)} step={0.5} defaultValue={Number(p.discountPct)} className="input" />
                </div>
                <div>
                  <label className="label">Valid until</label>
                  <input
                    name="validUntil"
                    type="date"
                    defaultValue={p.validUntil ? new Date(p.validUntil).toISOString().slice(0, 10) : ""}
                    className="input"
                  />
                </div>
              </div>
            </fieldset>
            {editable && <p className="text-xs text-muted">Saving any change clears approvals, so both of you see the final version.</p>}
          </form>

          <section className="card p-5">
            <h2 className="h2">Quote</h2>
            <p className="mt-1 text-xs text-muted">
              Lines are copied from the rate card, so later price changes don&apos;t alter this proposal. Optional lines are add ons the client can switch on.
            </p>
            <div className="mt-4 space-y-2">
              {items.map((i) => {
                const priced = all.lines.find((l) => l.id === i.id);
                return (
                  <form key={i.id} action={updateItem} className="rounded-lg border border-line p-3">
                    <input type="hidden" name="id" value={i.id} />
                    <input type="hidden" name="proposalId" value={p.id} />
                    <fieldset disabled={!editable} className="grid gap-2 sm:grid-cols-[2fr_70px_110px_auto]">
                      <input name="name" defaultValue={i.name} className="input font-medium" />
                      <input name="quantity" type="number" min={1} defaultValue={i.quantity} className="input" title="Quantity" />
                      <input name="basePriceUsd" type="number" min={0} defaultValue={i.basePriceUsd} className="input" title="Base price, USD" />
                      <div className="flex items-center gap-2">
                        <label className="flex items-center gap-1 text-xs">
                          <input type="checkbox" name="optional" defaultChecked={i.optional} /> Optional
                        </label>
                      </div>
                      <textarea name="description" defaultValue={i.description} rows={2} className="input sm:col-span-4" placeholder="What's included, for the client" />
                    </fieldset>
                    <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-xs text-muted">
                      <span>
                        {i.deliveredBy} · {UNIT_LABEL[i.unit]} · base {usd(i.basePriceUsd)}
                        {i.feeApplies ? "" : " · no fee"} · client {usd(priced?.clientUsd ?? 0)}
                      </span>
                      {editable && (
                        <span className="flex gap-2">
                          <button className="btn-ghost btn-sm">Save line</button>
                          <button formAction={removeItem} className="btn-ghost btn-sm">
                            Remove
                          </button>
                        </span>
                      )}
                    </div>
                  </form>
                );
              })}
            </div>
            {editable && (
              <form action={addItem} className="mt-4 flex gap-2">
                <input type="hidden" name="proposalId" value={p.id} />
                <select name="serviceId" className="input" required defaultValue="">
                  <option value="" disabled>
                    Add from the rate card
                  </option>
                  {groups.map((g) => (
                    <optgroup key={g} label={g}>
                      {services
                        .filter((x) => x.group === g)
                        .map((x) => (
                          <option key={x.id} value={x.id}>
                            {x.name} · {usd(x.basePriceUsd)}
                            {x.priceAgreed ? "" : " (rate not agreed)"}
                          </option>
                        ))}
                    </optgroup>
                  ))}
                </select>
                <button className="btn btn-sm shrink-0">Add</button>
              </form>
            )}
          </section>

          <form action={setCaseStudies} className="card p-5">
            <input type="hidden" name="proposalId" value={p.id} />
            <div className="flex items-center justify-between">
              <h2 className="h2">Case studies</h2>
              {editable && <button className="btn btn-sm">Save picks</button>}
            </div>
            <p className="mt-1 text-xs text-muted">Pick the most relevant for this lead, up to six. Only ready ones can go out.</p>
            <fieldset disabled={!editable} className="mt-3 grid gap-2 sm:grid-cols-2">
              {library.map((c) => (
                <label key={c.id} className="flex items-start gap-2 rounded-lg border border-line p-3 text-sm">
                  <input type="checkbox" name="caseStudyId" value={c.id} defaultChecked={picked.has(c.id)} className="mt-1" />
                  <span>
                    <span className="font-medium">{c.title}</span>
                    <span className="block text-xs text-muted">
                      {c.client} · {c.visibility === "public" ? "Public" : "Proposal only"}
                      {c.ready ? "" : " · not ready"}
                    </span>
                  </span>
                </label>
              ))}
              {library.length === 0 && (
                <p className="text-sm text-muted">
                  The library is empty. <Link href="/library" className="underline">Add case studies</Link>.
                </p>
              )}
            </fieldset>
          </form>
        </div>

        <div className="space-y-6">
          <section className="card p-5">
            <h2 className="h2">The split</h2>
            <p className="mt-1 text-xs text-muted">Internal only. The client sees the client price.</p>
            <table className="mt-3 w-full text-sm">
              <tbody className="divide-y divide-line">
                <Row k="Client price" v={usd(core.clientTotalUsd)} strong />
                {core.discountUsd > 0 && <Row k={`Discount (${Number(p.discountPct)}%)`} v={`−${usd(core.discountUsd)}`} />}
                <Row k={`${s.partnerName} fee`} v={usd(core.partnerFeeUsd)} />
                <Row k={`${s.partnerName} team lines`} v={usd(core.partnerTeamUsd)} />
                <Row k="Studio invoices" v={`${usd(core.studioInvoiceUsd)} (${gbp(core.studioInvoiceUsd / rate)})`} strong />
              </tbody>
            </table>
            {all.clientTotalUsd !== core.clientTotalUsd && (
              <p className="mt-3 text-xs text-muted">
                With every add on: client {usd(all.clientTotalUsd)}, studio {usd(all.studioInvoiceUsd)}.
              </p>
            )}
            <p className="mt-3 text-xs text-muted">
              {s.feeMethod === "gross_up" ? "Fee built into the client price" : "Fee added on top"} · ${rate.toFixed(2)} to the pound
              {s.feeConfirmed ? "" : " · fee rule not confirmed yet"}
            </p>
          </section>

          <section className="card space-y-4 p-5">
            <h2 className="h2">Sign off</h2>
            {problems.length > 0 ? (
              <ul className="space-y-1 text-sm text-bad">
                {problems.map((x) => (
                  <li key={x}>{x}</li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-good">Checks pass. Nothing on the page breaks the branding rules.</p>
            )}
            <div className="text-sm">
              <p>
                Studio: {p.studioApprovedAt ? `approved ${when(p.studioApprovedAt)}` : "not yet"}
                <br />
                {s.partnerName}: {p.partnerApprovedAt ? `approved ${when(p.partnerApprovedAt)}` : "not yet"}
              </p>
              <p className="mt-1 text-xs text-muted">
                {needsBoth
                  ? `Both of you approve the first ${s.jointApprovalCount}. ${sentSoFar} gone out so far.`
                  : "One approval is enough now."}
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              {p.status === "draft" && (
                <form action={requestReview}>
                  <input type="hidden" name="id" value={p.id} />
                  <button className="btn-ghost btn-sm" disabled={problems.length > 0}>
                    Ask for review
                  </button>
                </form>
              )}
              {["draft", "in_review"].includes(p.status) && (
                <form action={approveProposal}>
                  <input type="hidden" name="id" value={p.id} />
                  <button
                    className="btn btn-sm"
                    disabled={problems.length > 0 || Boolean(me.role === "studio" ? p.studioApprovedAt : p.partnerApprovedAt)}
                  >
                    Approve as {me.name}
                  </button>
                </form>
              )}
              {p.status === "approved" && (
                <form action={publishProposal}>
                  <input type="hidden" name="id" value={p.id} />
                  <button className="btn btn-sm" disabled={problems.length > 0}>
                    Publish the link
                  </button>
                </form>
              )}
              {p.status === "published" && (
                <form action={withdrawProposal}>
                  <input type="hidden" name="id" value={p.id} />
                  <button className="btn-ghost btn-sm">Take offline</button>
                </form>
              )}
            </div>
            <p className="text-xs text-muted">Publishing makes the link work. It sends nothing. You share the link yourselves.</p>
          </section>

          {["published", "accepted"].includes(p.status) && (
            <section className="card space-y-3 p-5">
              <h2 className="h2">Client link</h2>
              <CopyLink url={`${appUrl}/p/${p.slug}`} />
              <p className="text-xs text-muted">
                Opened {views.n} time{views.n === 1 ? "" : "s"}
                {views.last ? `, last ${when(views.last)}` : ""}. Live since {day(p.publishedAt)}.
              </p>
            </section>
          )}

          {p.status === "accepted" && (
            <section className="card space-y-2 border-good/40 p-5">
              <h2 className="h2 text-good">They&apos;d like to go ahead</h2>
              <p className="text-sm">
                {p.acceptedName} on {day(p.acceptedAt)}
              </p>
              {p.acceptedMessage && <p className="whitespace-pre-wrap rounded-lg bg-bg p-3 text-sm">{p.acceptedMessage}</p>}
              <p className="text-sm">
                Picked:{" "}
                {items
                  .filter((i) => p.acceptedItemIds?.includes(i.id))
                  .map((i) => i.name)
                  .join(", ")}
              </p>
              <p className="text-xs text-muted">Contract and billing happen outside this tool.</p>
            </section>
          )}
        </div>
      </div>
    </div>
  );
}

function Row({ k, v, strong }: { k: string; v: string; strong?: boolean }) {
  return (
    <tr>
      <td className="py-2 text-muted">{k}</td>
      <td className={`py-2 text-right tabular-nums ${strong ? "font-semibold" : ""}`}>{v}</td>
    </tr>
  );
}
