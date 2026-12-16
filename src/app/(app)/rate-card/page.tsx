import { listRateCardChanges, listServices, getSettings } from "@/lib/data";
import { saveService } from "@/app/actions";
import { clientUnitPrice, feePctFor, usd, type FeeMethod } from "@/lib/pricing";
import { UNIT_LABEL, when } from "@/lib/labels";
import type { Service } from "@/lib/db/schema";

export default async function RateCard() {
  const [services, changes, s] = await Promise.all([listServices(), listRateCardChanges(), getSettings()]);
  const fee = { feePct: feePctFor("standard", s), method: s.feeMethod as FeeMethod };
  const groups = [...new Set(services.map((x) => x.group))];

  return (
    <div className="space-y-8">
      <div>
        <h1 className="h1">Rate card</h1>
        <p className="mt-1 max-w-2xl text-sm text-muted">
          Base price is what the person delivering it is paid, in US dollars. The client price adds the {s.partnerName} fee where it applies
          ({Number(s.feeStandardPct)}% shown here, {Number(s.feeHigherPct)}% on higher fee leads). Every change is logged.
        </p>
      </div>

      {groups.map((g) => (
        <section key={g} className="space-y-2">
          <h2 className="h2">{g}</h2>
          {services
            .filter((x) => x.group === g)
            .map((x) => (
              <ServiceForm key={x.id} s={x} client={usd(clientUnitPrice(x.basePriceUsd, x.feeApplies, fee))} />
            ))}
        </section>
      ))}

      <section className="space-y-2">
        <h2 className="h2">Add a service</h2>
        <ServiceForm />
      </section>

      <section className="card p-5">
        <h2 className="h2">Change log</h2>
        <ul className="mt-3 divide-y divide-line text-sm">
          {changes.map(({ c, who, service }) => (
            <li key={c.id} className="flex justify-between gap-4 py-2">
              <span>
                <span className="font-medium">{who}</span> {c.field === "created" ? "added" : `changed ${c.field} on`} {service}
                {c.field !== "created" && (
                  <span className="text-muted">
                    {" "}
                    from {c.oldValue || "blank"} to {c.newValue || "blank"}
                  </span>
                )}
              </span>
              <span className="shrink-0 text-xs text-muted">{when(c.createdAt)}</span>
            </li>
          ))}
          {changes.length === 0 && <li className="py-2 text-muted">No changes yet.</li>}
        </ul>
      </section>
    </div>
  );
}

function ServiceForm({ s, client }: { s?: Service; client?: string }) {
  return (
    <form action={saveService} className={`card p-4 ${s && !s.active ? "opacity-60" : ""}`}>
      {s && <input type="hidden" name="id" value={s.id} />}
      <div className="grid gap-2 md:grid-cols-[1fr_2fr_1fr_1fr_110px_80px]">
        <Lbl t="Group">
          <input name="group" defaultValue={s?.group ?? ""} className="input" required />
        </Lbl>
        <Lbl t="Service">
          <input name="name" defaultValue={s?.name ?? ""} className="input font-medium" required />
        </Lbl>
        <Lbl t="Delivered by">
          <input name="deliveredBy" defaultValue={s?.deliveredBy ?? ""} className="input" required />
        </Lbl>
        <Lbl t="Unit">
          <select name="unit" defaultValue={s?.unit ?? "fixed"} className="input">
            {Object.entries(UNIT_LABEL).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </select>
        </Lbl>
        <Lbl t="Base, USD">
          <input name="basePriceUsd" type="number" min={0} defaultValue={s?.basePriceUsd ?? 0} className="input" />
        </Lbl>
        <Lbl t="Weeks">
          <input name="durationWeeks" type="number" min={0} step={0.5} defaultValue={s?.durationWeeks ?? ""} className="input" />
        </Lbl>
      </div>
      <textarea name="description" defaultValue={s?.description ?? ""} rows={2} className="input mt-2" placeholder="What's included, as the client will read it" />
      <div className="mt-2 flex flex-wrap items-center gap-4 text-xs">
        <select name="ownerRole" defaultValue={s?.ownerRole ?? "studio"} className="input w-auto py-1 text-xs">
          <option value="studio">Studio service</option>
          <option value="partner">Partner team service</option>
        </select>
        <label className="flex items-center gap-1.5">
          <input type="checkbox" name="feeApplies" defaultChecked={s?.feeApplies ?? true} /> Fee applies
        </label>
        <label className="flex items-center gap-1.5">
          <input type="checkbox" name="priceAgreed" defaultChecked={s?.priceAgreed ?? false} /> Price agreed by both
        </label>
        <label className="flex items-center gap-1.5">
          <input type="checkbox" name="active" defaultChecked={s?.active ?? true} /> Active
        </label>
        {client && <span className="text-muted">Client price {client}</span>}
        {s && !s.priceAgreed && <span className="chip border-warn/40 text-warn">Rate to agree</span>}
        <button className="btn btn-sm ml-auto">{s ? "Save" : "Add service"}</button>
      </div>
    </form>
  );
}

function Lbl({ t, children }: { t: string; children: React.ReactNode }) {
  return (
    <div>
      <label className="label">{t}</label>
      {children}
    </div>
  );
}
