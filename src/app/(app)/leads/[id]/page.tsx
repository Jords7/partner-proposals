import Link from "next/link";
import { notFound } from "next/navigation";
import { getLead, getSettings } from "@/lib/data";
import { addNote, createProposal, resolveNote, setLeadStatus, updateLead } from "@/app/actions";
import { HIGHER_FEE_REASONS, PROPOSAL_LABEL, STATUS_LABEL, STATUS_ORDER, when } from "@/lib/labels";

export default async function LeadPage({ params }: PageProps<"/leads/[id]">) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const [data, s] = await Promise.all([getLead(id), getSettings()]);
  if (!data) notFound();
  const { lead, notes, proposals, activity } = data;
  const openQs = notes.filter((n) => n.note.kind === "question" && !n.note.resolved);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <Link href="/" className="text-xs text-muted hover:text-ink">
            Leads
          </Link>
          <h1 className="h1">{lead.company}</h1>
          <p className="mt-1 text-sm text-muted">
            {STATUS_LABEL[lead.status]} · added {when(lead.createdAt)}
          </p>
        </div>
        <div className="flex flex-wrap gap-1">
          {STATUS_ORDER.map((st) => (
            <form key={st} action={setLeadStatus}>
              <input type="hidden" name="id" value={lead.id} />
              <input type="hidden" name="status" value={st} />
              <button className={st === lead.status ? "btn btn-sm" : "btn-ghost btn-sm"}>{STATUS_LABEL[st]}</button>
            </form>
          ))}
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-[1.3fr_1fr]">
        <div className="space-y-6">
          <section className="card p-5">
            <div className="flex items-center justify-between">
              <h2 className="h2">Proposals</h2>
              <form action={createProposal}>
                <input type="hidden" name="leadId" value={lead.id} />
                <button className="btn btn-sm">New proposal</button>
              </form>
            </div>
            {proposals.length === 0 ? (
              <p className="mt-3 text-sm text-muted">None yet.</p>
            ) : (
              <ul className="mt-3 divide-y divide-line">
                {proposals.map((p) => (
                  <li key={p.id} className="flex items-center justify-between gap-3 py-2.5 text-sm">
                    <Link href={`/proposals/${p.id}`} className="font-medium hover:underline">
                      {p.title}
                    </Link>
                    <div className="flex items-center gap-2">
                      <span className="chip">{PROPOSAL_LABEL[p.status]}</span>
                      <form action={createProposal}>
                        <input type="hidden" name="leadId" value={lead.id} />
                        <input type="hidden" name="fromId" value={p.id} />
                        <button className="btn-ghost btn-sm">Copy as new version</button>
                      </form>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="card p-5">
            <h2 className="h2">Notes and questions</h2>
            {openQs.length > 0 && (
              <p className="mt-2 text-sm text-warn">
                {openQs.length} open question{openQs.length > 1 ? "s" : ""}
              </p>
            )}
            <ul className="mt-3 space-y-3">
              {notes.map(({ note, author }) => (
                <li
                  key={note.id}
                  className={`rounded-lg border p-3 text-sm ${
                    note.kind === "question" && !note.resolved ? "border-warn/40 bg-warn/5" : "border-line"
                  }`}
                >
                  <div className="flex items-center justify-between text-xs text-muted">
                    <span>
                      <span className="font-medium text-ink">{author ?? "Someone"}</span>
                      {note.kind === "question" ? (note.resolved ? " asked (answered)" : " asked") : ""}
                    </span>
                    <span>{when(note.createdAt)}</span>
                  </div>
                  <p className="mt-1.5 whitespace-pre-wrap">{note.body}</p>
                  {note.kind === "question" && !note.resolved && (
                    <form action={resolveNote} className="mt-2">
                      <input type="hidden" name="id" value={note.id} />
                      <input type="hidden" name="leadId" value={lead.id} />
                      <button className="btn-ghost btn-sm">Mark answered</button>
                    </form>
                  )}
                </li>
              ))}
            </ul>
            <form action={addNote} className="mt-4 space-y-2">
              <input type="hidden" name="leadId" value={lead.id} />
              <textarea name="body" rows={3} className="input" placeholder="Add a note, or ask the other person something" required />
              <div className="flex gap-2">
                <button className="btn btn-sm" name="kind" value="note">
                  Add note
                </button>
                <button className="btn-ghost btn-sm" name="kind" value="question">
                  Ask a question
                </button>
              </div>
            </form>
          </section>
        </div>

        <div className="space-y-6">
          <form action={updateLead} className="card space-y-3 p-5">
            <h2 className="h2">Details</h2>
            <input type="hidden" name="id" value={lead.id} />
            <F name="company" label="Company" v={lead.company} />
            <div className="grid grid-cols-2 gap-3">
              <F name="contactName" label="Contact" v={lead.contactName} />
              <F name="contactEmail" label="Email" v={lead.contactEmail} />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <F name="website" label="Website" v={lead.website} />
              <F name="source" label="Source" v={lead.source} />
            </div>
            <div>
              <label className="label">What they need</label>
              <textarea name="summary" rows={4} className="input" defaultValue={lead.summary} />
            </div>
            <div>
              <label className="label">Branding</label>
              <select name="branding" className="input" defaultValue={lead.branding}>
                <option value="partner">{s.partnerName} only</option>
                <option value="co_branded">Co-branded</option>
              </select>
            </div>
            <div className="rounded-lg bg-bg p-3">
              <p className="label">Partner fee on this lead</p>
              <div className="grid grid-cols-2 gap-3">
                <select name="feeTier" className="input" defaultValue={lead.feeTier}>
                  <option value="standard">Standard, {Number(s.feeStandardPct)}%</option>
                  <option value="higher">Higher, {Number(s.feeHigherPct)}%</option>
                </select>
                <label className="flex items-center gap-2 text-sm">
                  <input type="checkbox" name="feeAgreed" defaultChecked={lead.feeAgreed} /> Agreed by both
                </label>
              </div>
              <label className="label mt-3">Reason for the higher fee</label>
              <select name="feeReason" className="input" defaultValue={lead.feeReason}>
                <option value="">Not needed at the standard fee</option>
                {HIGHER_FEE_REASONS.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>
              <p className="mt-2 text-xs text-muted">Set before the proposal goes. Changing it posts to Slack.</p>
            </div>
            <button className="btn btn-sm">Save details</button>
          </form>

          <section className="card p-5">
            <h2 className="h2">History</h2>
            <ul className="mt-3 space-y-2 text-xs">
              {activity.map(({ a, who }) => (
                <li key={a.id} className="flex justify-between gap-3">
                  <span>
                    <span className="font-medium">{who ?? "Client"}</span> {a.label}
                  </span>
                  <span className="shrink-0 text-muted">{when(a.createdAt)}</span>
                </li>
              ))}
            </ul>
          </section>
        </div>
      </div>
    </div>
  );
}

function F({ name, label, v }: { name: string; label: string; v: string }) {
  return (
    <div>
      <label className="label">{label}</label>
      <input name={name} defaultValue={v} className="input" />
    </div>
  );
}
