import Link from "next/link";
import { listLeads, recentActivity, getSettings } from "@/lib/data";
import { STATUS_LABEL, STATUS_ORDER, when } from "@/lib/labels";

const BOARD = STATUS_ORDER.filter((s) => s !== "lost");

export default async function Board() {
  const [leads, activity, s] = await Promise.all([listLeads(), recentActivity(12), getSettings()]);
  const lost = leads.filter((l) => l.status === "lost");
  return (
    <div className="space-y-8">
      <div className="flex items-end justify-between">
        <div>
          <h1 className="h1">Leads</h1>
          <p className="mt-1 text-sm text-muted">The shared board. Slack posts what needs action.</p>
        </div>
        <Link href="/leads/new" className="btn">
          New lead
        </Link>
      </div>

      {!s.feeConfirmed && (
        <p className="rounded-lg border border-warn/30 bg-warn/5 px-4 py-3 text-sm text-warn">
          The fee rule isn&apos;t marked as confirmed yet. Check it in <Link href="/settings" className="underline">Settings</Link> before a proposal goes out.
        </p>
      )}

      <div className="grid gap-3 overflow-x-auto pb-2" style={{ gridTemplateColumns: `repeat(${BOARD.length}, minmax(165px, 1fr))` }}>
        {BOARD.map((status) => {
          const col = leads.filter((l) => l.status === status);
          return (
            <section key={status} className="min-h-40 rounded-xl bg-line/40 p-2">
              <h2 className="flex items-center justify-between px-1.5 pb-2 text-xs font-semibold text-muted">
                {STATUS_LABEL[status]} <span>{col.length}</span>
              </h2>
              <div className="space-y-2">
                {col.map((l) => (
                  <Link key={l.id} href={`/leads/${l.id}`} className="card block p-3 transition hover:border-ink">
                    <p className="text-sm font-medium">{l.company}</p>
                    {l.contactName && <p className="text-xs text-muted">{l.contactName}</p>}
                    <div className="mt-2 flex flex-wrap gap-1">
                      <span className="chip">{l.feeTier === "higher" ? `${Number(s.feeHigherPct)}%` : `${Number(s.feeStandardPct)}%`}</span>
                      {l.branding === "co_branded" && <span className="chip">Co-branded</span>}
                      {l.openQuestions > 0 && (
                        <span className="chip border-warn/40 text-warn">
                          {l.openQuestions} question{l.openQuestions > 1 ? "s" : ""}
                        </span>
                      )}
                    </div>
                  </Link>
                ))}
              </div>
            </section>
          );
        })}
      </div>

      <div className="grid gap-6 md:grid-cols-[2fr_1fr]">
        <section className="card p-5">
          <h2 className="h2">Recent activity</h2>
          {activity.length === 0 ? (
            <p className="mt-3 text-sm text-muted">Nothing yet.</p>
          ) : (
            <ul className="mt-3 divide-y divide-line text-sm">
              {activity.map(({ a, who }) => (
                <li key={a.id} className="flex justify-between gap-4 py-2">
                  <span>
                    <span className="font-medium">{who ?? "Client"}</span> {a.label}
                  </span>
                  <span className="shrink-0 text-xs text-muted">{when(a.createdAt)}</span>
                </li>
              ))}
            </ul>
          )}
        </section>
        {lost.length > 0 && (
          <section className="card p-5">
            <h2 className="h2">Lost</h2>
            <ul className="mt-3 space-y-1 text-sm">
              {lost.map((l) => (
                <li key={l.id}>
                  <Link href={`/leads/${l.id}`} className="text-muted hover:text-ink">
                    {l.company}
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
    </div>
  );
}
