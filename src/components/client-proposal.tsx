"use client";

import { useActionState, useMemo, useState } from "react";
import { acceptProposal, type AcceptState } from "@/app/actions";

export type ClientItem = {
  id: string;
  name: string;
  description: string;
  quantity: number;
  unitLabel: string;
  optional: boolean;
  priceUsd: number; // after discount
  listPriceUsd: number; // before discount
};

export type ClientCase = {
  id: string;
  title: string;
  client: string;
  summary: string;
  imageUrl: string;
  linkUrl: string;
  stats: { label: string; value: string }[];
};

export type ClientProposalProps = {
  slug: string;
  preview: boolean;
  brand: string;
  coBrand: string | null;
  company: string;
  title: string;
  intro: string;
  sections: { heading: string; body: string }[];
  timeline: { label: string; weeks: number }[];
  items: ClientItem[];
  discountPct: number;
  validUntil: string | null;
  cases: ClientCase[];
  bookCallUrl: string;
  replyEmail: string;
  accepted: { name: string; at: string } | null;
  closed: boolean;
};

const money = (n: number) =>
  new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 }).format(n);

export function ClientProposal(props: ClientProposalProps) {
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [state, action, pending] = useActionState<AcceptState, FormData>(acceptProposal, {});
  const included = props.items.filter((i) => !i.optional || picked.has(i.id));
  const total = included.reduce((a, i) => a + i.priceUsd, 0);
  const list = included.reduce((a, i) => a + i.listPriceUsd, 0);
  const weeks = props.timeline.reduce((a, t) => a + t.weeks, 0);
  const core = props.items.filter((i) => !i.optional);
  const addOns = props.items.filter((i) => i.optional);
  const done = state.ok || props.accepted;
  const shades = useMemo(() => ["#1b1b1f", "#3a3a40", "#5b5b63", "#7d7d86", "#a0a0a8", "#c3c3ca"], []);

  return (
    <div className="min-h-screen bg-[#fbfaf7] text-[#16161a]">
      {props.preview && (
        <div className="sticky top-0 z-20 bg-[#16161a] px-4 py-2 text-center text-xs text-white">
          Preview. This is what the client will see. The accept button is switched off here.
        </div>
      )}
      <header className="mx-auto flex max-w-4xl items-center justify-between px-6 pt-8 text-sm">
        <span className="font-semibold tracking-tight">
          {props.brand}
          {props.coBrand && <span className="font-normal text-[#6b6a66]"> × {props.coBrand}</span>}
        </span>
        {props.validUntil && <span className="text-[#6b6a66]">Valid until {props.validUntil}</span>}
      </header>

      <section className="mx-auto max-w-4xl px-6 pb-14 pt-20">
        <p className="text-sm font-medium text-[#6b6a66]">Proposal for {props.company}</p>
        <h1 className="mt-3 max-w-3xl text-4xl font-semibold leading-[1.05] tracking-tight sm:text-6xl">{props.title}</h1>
        {props.intro && <p className="mt-6 max-w-2xl text-lg leading-relaxed text-[#3a3a40]">{props.intro}</p>}
      </section>

      {props.sections.length > 0 && (
        <section className="mx-auto max-w-4xl space-y-12 border-t border-[#e4e2dc] px-6 py-14">
          {props.sections.map((s, i) => (
            <div key={i} className="grid gap-4 sm:grid-cols-[220px_1fr]">
              <h2 className="text-base font-semibold">{s.heading}</h2>
              <div className="space-y-4 text-[17px] leading-relaxed text-[#2a2a2f]">
                {s.body
                  .split(/\n\s*\n/)
                  .filter(Boolean)
                  .map((para, j) => (
                    <p key={j} className="whitespace-pre-line">
                      {para}
                    </p>
                  ))}
              </div>
            </div>
          ))}
        </section>
      )}

      {props.timeline.length > 0 && (
        <section className="mx-auto max-w-4xl border-t border-[#e4e2dc] px-6 py-14">
          <div className="grid gap-4 sm:grid-cols-[220px_1fr]">
            <h2 className="text-base font-semibold">
              Timeline
              <span className="block text-sm font-normal text-[#6b6a66]">About {weeks} weeks</span>
            </h2>
            <div>
              <div className="flex h-3 overflow-hidden rounded-full">
                {props.timeline.map((t, i) => (
                  <div key={i} style={{ flex: t.weeks || 0.25, background: shades[i % shades.length] }} />
                ))}
              </div>
              <ol className="mt-5 space-y-2.5">
                {props.timeline.map((t, i) => (
                  <li key={i} className="flex items-center justify-between gap-4 text-[15px]">
                    <span className="flex items-center gap-3">
                      <span className="h-2.5 w-2.5 rounded-full" style={{ background: shades[i % shades.length] }} />
                      {t.label}
                    </span>
                    <span className="text-[#6b6a66]">
                      {t.weeks} week{t.weeks === 1 ? "" : "s"}
                    </span>
                  </li>
                ))}
              </ol>
            </div>
          </div>
        </section>
      )}

      <section className="mx-auto max-w-4xl border-t border-[#e4e2dc] px-6 py-14">
        <div className="grid gap-4 sm:grid-cols-[220px_1fr]">
          <h2 className="text-base font-semibold">Investment</h2>
          <div>
            <ul className="divide-y divide-[#e4e2dc]">
              {core.map((i) => (
                <Line key={i.id} item={i} />
              ))}
            </ul>
            {addOns.length > 0 && (
              <>
                <p className="mt-8 text-sm font-medium text-[#6b6a66]">Add ons. Switch on any you&apos;d like.</p>
                <ul className="mt-2 divide-y divide-[#e4e2dc]">
                  {addOns.map((i) => (
                    <Line
                      key={i.id}
                      item={i}
                      toggle={{
                        on: picked.has(i.id),
                        set: (on) => {
                          const next = new Set(picked);
                          if (on) next.add(i.id);
                          else next.delete(i.id);
                          setPicked(next);
                        },
                        disabled: Boolean(done) || props.closed,
                      }}
                    />
                  ))}
                </ul>
              </>
            )}
            <div className="mt-6 rounded-2xl bg-[#16161a] p-6 text-white">
              {list !== total && (
                <p className="flex justify-between text-sm text-white/60">
                  <span>Discount ({props.discountPct}%)</span>
                  <span>−{money(list - total)}</span>
                </p>
              )}
              <p className="mt-1 flex items-baseline justify-between">
                <span className="text-sm text-white/70">Total</span>
                <span className="text-3xl font-semibold tabular-nums">{money(total)}</span>
              </p>
              <p className="mt-1 text-right text-xs text-white/50">US dollars</p>
            </div>
          </div>
        </div>
      </section>

      {props.cases.length > 0 && (
        <section className="border-t border-[#e4e2dc] bg-white py-14">
          <div className="mx-auto max-w-4xl px-6">
            <h2 className="text-base font-semibold">Recent work</h2>
            <div className="mt-6 grid gap-5 sm:grid-cols-2">
              {props.cases.map((c) => (
                <article key={c.id} className="overflow-hidden rounded-2xl border border-[#e4e2dc] bg-[#fbfaf7]">
                  {c.imageUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={c.imageUrl} alt="" className="aspect-[16/10] w-full object-cover" />
                  ) : (
                    <div className="grid aspect-[16/10] place-items-center bg-[#ecebe6] text-sm text-[#6b6a66]">{c.client}</div>
                  )}
                  <div className="p-5">
                    <p className="text-xs font-medium uppercase tracking-wider text-[#6b6a66]">{c.client}</p>
                    <h3 className="mt-1 text-lg font-semibold">{c.title}</h3>
                    {c.summary && <p className="mt-2 text-[15px] leading-relaxed text-[#3a3a40]">{c.summary}</p>}
                    {c.stats.length > 0 && (
                      <dl className="mt-4 grid grid-cols-2 gap-3">
                        {c.stats.map((s) => (
                          <div key={s.label}>
                            <dt className="text-xs text-[#6b6a66]">{s.label}</dt>
                            <dd className="text-xl font-semibold">{s.value}</dd>
                          </div>
                        ))}
                      </dl>
                    )}
                    {c.linkUrl && (
                      <a href={c.linkUrl} target="_blank" rel="noreferrer" className="mt-4 inline-block text-sm font-medium underline underline-offset-4">
                        See the work
                      </a>
                    )}
                  </div>
                </article>
              ))}
            </div>
          </div>
        </section>
      )}

      <section className="mx-auto max-w-4xl border-t border-[#e4e2dc] px-6 py-16">
        <div className="grid gap-4 sm:grid-cols-[220px_1fr]">
          <h2 className="text-base font-semibold">Next steps</h2>
          <div>
            {done ? (
              <div className="rounded-2xl border border-[#1f7a4d]/30 bg-[#1f7a4d]/5 p-6">
                <p className="text-lg font-semibold">Thank you{props.accepted ? `, ${props.accepted.name}` : ""}.</p>
                <p className="mt-1 text-[15px] text-[#3a3a40]">
                  We&apos;ve got it and we&apos;ll be in touch shortly to agree the paperwork and a start date.
                </p>
              </div>
            ) : props.closed ? (
              <p className="text-[15px] text-[#3a3a40]">This proposal is no longer open. Get in touch and we&apos;ll refresh it.</p>
            ) : (
              <form action={action} className="space-y-3">
                <p className="text-[15px] text-[#3a3a40]">
                  Happy with this? Let us know and we&apos;ll send the paperwork. Nothing is charged here.
                </p>
                <input type="hidden" name="slug" value={props.slug} />
                {[...picked].map((id) => (
                  <input key={id} type="hidden" name="item" value={id} />
                ))}
                <input name="name" required placeholder="Your name" className="w-full rounded-xl border border-[#d9d7d0] bg-white px-4 py-3 text-[15px] outline-none focus:border-[#16161a]" />
                <textarea
                  name="message"
                  rows={3}
                  placeholder="Anything we should know (optional)"
                  className="w-full rounded-xl border border-[#d9d7d0] bg-white px-4 py-3 text-[15px] outline-none focus:border-[#16161a]"
                />
                {state.error && <p className="text-sm text-[#b3261e]">{state.error}</p>}
                <button
                  disabled={pending || props.preview}
                  className="w-full rounded-xl bg-[#16161a] px-5 py-3.5 text-[15px] font-medium text-white transition hover:opacity-90 disabled:opacity-50 sm:w-auto"
                >
                  {pending ? "Sending" : `We'd like to go ahead, ${money(total)}`}
                </button>
              </form>
            )}
            {(props.bookCallUrl || props.replyEmail) && (
              <div className="mt-6 flex flex-wrap gap-3 text-[15px]">
                {props.bookCallUrl && (
                  <a href={props.bookCallUrl} target="_blank" rel="noreferrer" className="rounded-xl border border-[#d9d7d0] px-4 py-2.5 hover:border-[#16161a]">
                    Book a call
                  </a>
                )}
                {props.replyEmail && (
                  <a
                    href={`mailto:${props.replyEmail}?subject=${encodeURIComponent(props.title)}`}
                    className="rounded-xl border border-[#d9d7d0] px-4 py-2.5 hover:border-[#16161a]"
                  >
                    Email us
                  </a>
                )}
              </div>
            )}
          </div>
        </div>
      </section>

      <footer className="mx-auto max-w-4xl px-6 pb-10 text-xs text-[#8a8983]">
        {props.brand}
        {props.coBrand ? ` × ${props.coBrand}` : ""}
      </footer>
    </div>
  );
}

function Line({
  item,
  toggle,
}: {
  item: ClientItem;
  toggle?: { on: boolean; set: (on: boolean) => void; disabled: boolean };
}) {
  const body = (
    <>
      <span className="min-w-0">
        <span className="block text-[16px] font-medium">
          {item.name}
          {item.quantity > 1 && (
            <span className="font-normal text-[#6b6a66]">
              {" "}
              × {item.quantity}
              {item.unitLabel ? ` ${item.unitLabel}` : ""}
            </span>
          )}
        </span>
        {item.description && <span className="mt-1 block whitespace-pre-line text-[14px] leading-relaxed text-[#5b5b63]">{item.description}</span>}
      </span>
      <span className="flex shrink-0 items-center gap-3">
        <span className={`tabular-nums ${toggle && !toggle.on ? "text-[#8a8983]" : ""}`}>{money(item.priceUsd)}</span>
        {toggle && (
          <span
            aria-hidden
            className={`relative h-6 w-10 rounded-full transition ${toggle.on ? "bg-[#16161a]" : "bg-[#d9d7d0]"}`}
          >
            <span className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition ${toggle.on ? "left-[18px]" : "left-0.5"}`} />
          </span>
        )}
      </span>
    </>
  );
  if (!toggle) return <li className="flex items-start justify-between gap-6 py-4">{body}</li>;
  return (
    <li>
      <label className={`flex cursor-pointer items-start justify-between gap-6 py-4 ${toggle.disabled ? "pointer-events-none" : ""}`}>
        <input type="checkbox" className="sr-only" checked={toggle.on} onChange={(e) => toggle.set(e.target.checked)} disabled={toggle.disabled} />
        {body}
      </label>
    </li>
  );
}
