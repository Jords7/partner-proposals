import { getSettings, listMembers } from "@/lib/data";
import { saveSettings } from "@/app/actions";
import { clientUnitPrice, usd, type FeeMethod } from "@/lib/pricing";
import { when } from "@/lib/labels";
import { requireMember } from "@/lib/auth/session";
import { InviteLink } from "@/components/invite-link";

export default async function SettingsPage() {
  const [me, s, members] = await Promise.all([requireMember(), getSettings(), listMembers()]);
  const ex = (pct: number) => usd(clientUnitPrice(10000, true, { feePct: pct, method: s.feeMethod as FeeMethod }));
  return (
    <div className="max-w-2xl space-y-6">
      <h1 className="h1">Settings</h1>
      <form action={saveSettings} className="card space-y-5 p-6">
        <section className="space-y-3">
          <h2 className="h2">Partner fee</h2>
          <p className="text-sm text-muted">
            Kept apart from prices, so changing it never edits the rate card. Proposals already published keep the price they went out at.
          </p>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="label">Standard %</label>
              <input name="feeStandardPct" type="number" step="0.5" defaultValue={Number(s.feeStandardPct)} className="input" />
            </div>
            <div>
              <label className="label">Higher % (any of the three reasons)</label>
              <input name="feeHigherPct" type="number" step="0.5" defaultValue={Number(s.feeHigherPct)} className="input" />
            </div>
          </div>
          <div>
            <label className="label">How it&apos;s worked out</label>
            <select name="feeMethod" defaultValue={s.feeMethod} className="input">
              <option value="gross_up">Built into the client price (grossed up)</option>
              <option value="on_top">Added on top of the base price</option>
            </select>
          </div>
          <p className="rounded-lg bg-bg p-3 text-sm">
            A $10,000 base becomes {ex(Number(s.feeStandardPct))} for the client at {Number(s.feeStandardPct)}%, or {ex(Number(s.feeHigherPct))} at{" "}
            {Number(s.feeHigherPct)}%.
          </p>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" name="feeConfirmed" defaultChecked={s.feeConfirmed} /> Both of us have confirmed this rule
          </label>
        </section>

        <section className="grid grid-cols-3 gap-3 border-t border-line pt-5">
          <div>
            <label className="label">Dollars to the pound</label>
            <input name="usdPerGbp" type="number" step="0.01" defaultValue={Number(s.usdPerGbp)} className="input" />
          </div>
          <div>
            <label className="label">Max discount %</label>
            <input name="maxDiscountPct" type="number" step="0.5" defaultValue={Number(s.maxDiscountPct)} className="input" />
          </div>
          <div>
            <label className="label">Both approve the first</label>
            <input name="jointApprovalCount" type="number" defaultValue={s.jointApprovalCount} className="input" />
          </div>
        </section>

        <section className="space-y-3 border-t border-line pt-5">
          <h2 className="h2">Client page</h2>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="label">Brand name</label>
              <input name="partnerName" defaultValue={s.partnerName} className="input" />
            </div>
            <div>
              <label className="label">Second name on co-branded pages</label>
              <input name="coBrandName" defaultValue={s.coBrandName} className="input" placeholder="Only shows on co-branded leads" />
            </div>
          </div>
          <div>
            <label className="label">Book a call link</label>
            <input name="bookCallUrl" defaultValue={s.bookCallUrl} className="input" placeholder="https://cal.com/..." />
          </div>
          <div>
            <label className="label">Reply email</label>
            <input name="replyEmail" defaultValue={s.replyEmail} className="input" />
          </div>
        </section>
        <div className="flex items-center justify-between">
          <span className="text-xs text-muted">Last changed {when(s.updatedAt)}</span>
          <button className="btn">Save settings</button>
        </div>
      </form>

      <section className="card p-6">
        <h2 className="h2">Who can sign in</h2>
        <ul className="mt-2 text-sm">
          {members.map((m) => (
            <li key={m.id} className="flex flex-wrap items-start justify-between gap-3 border-b border-line py-3 last:border-0">
              <span>
                {m.name}
                <span className="block text-xs text-muted">
                  {m.passwordHash ? "Has a password" : "Not signed in yet"} · {m.slackUserId ? "Tagged in Slack" : "Not linked to Slack yet"}
                </span>
              </span>
              {(me.role === "studio" || m.id === me.id) && (
                <InviteLink memberId={m.id} label={m.passwordHash ? "Make a password reset link" : "Make a sign in link"} />
              )}
            </li>
          ))}
        </ul>
        <p className="mt-3 text-xs text-muted">Slack posts go to one shared channel. Set SLACK_WEBHOOK_URL on the server to switch them on.</p>
      </section>
    </div>
  );
}
