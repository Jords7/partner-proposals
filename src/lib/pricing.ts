/**
 * Pricing maths. Pure, no database, unit tested in pricing.test.ts.
 *
 * Every line has a base price: what the person delivering it is paid.
 * When the partner fee applies to a line, the client price is worked out from the base:
 *   gross_up: client = base / (1 - fee). The partner keeps fee% of the client price.
 *   on_top:   client = base * (1 + fee). The partner keeps the amount added.
 * A discount comes off the client price, and the fee and payouts shrink in proportion.
 * All amounts are whole US dollars.
 */

export type FeeMethod = "gross_up" | "on_top";
export type OwnerRole = "studio" | "partner";

export type PriceLine = {
  id: string;
  basePriceUsd: number;
  quantity: number;
  feeApplies: boolean;
  ownerRole: OwnerRole;
  optional?: boolean;
};

export type FeeSettings = {
  feePct: number; // e.g. 15
  method: FeeMethod;
};

export type LineResult = {
  id: string;
  clientUsd: number; // before discount
  clientAfterDiscountUsd: number;
  partnerFeeUsd: number;
  payoutUsd: number; // to whoever delivers it
  ownerRole: OwnerRole;
};

export type Totals = {
  lines: LineResult[];
  subtotalUsd: number;
  discountUsd: number;
  clientTotalUsd: number;
  partnerFeeUsd: number;
  studioInvoiceUsd: number;
  partnerTeamUsd: number;
};

function assertPct(pct: number, label: string) {
  if (!Number.isFinite(pct) || pct < 0 || pct >= 100) {
    throw new Error(`${label} must be between 0 and 99.99`);
  }
}

/** Client price for one unit of a line, before any discount. */
export function clientUnitPrice(base: number, feeApplies: boolean, fee: FeeSettings): number {
  assertPct(fee.feePct, "Fee");
  if (!feeApplies) return Math.round(base);
  const f = fee.feePct / 100;
  return fee.method === "gross_up" ? Math.round(base / (1 - f)) : Math.round(base * (1 + f));
}

export function priceLines(
  lines: PriceLine[],
  fee: FeeSettings,
  discountPct = 0,
  includedIds?: Set<string>,
): Totals {
  assertPct(discountPct, "Discount");
  const d = discountPct / 100;
  const out: LineResult[] = [];

  for (const line of lines) {
    if (line.optional && includedIds && !includedIds.has(line.id)) continue;
    if (line.optional && !includedIds) continue;
    const qty = Math.max(0, Math.floor(line.quantity));
    const clientUsd = clientUnitPrice(line.basePriceUsd, line.feeApplies, fee) * qty;
    const clientAfterDiscountUsd = Math.round(clientUsd * (1 - d));
    // The person delivering gets exactly their base (less any discount). Rounding lands on the fee.
    const payoutUsd = line.feeApplies ? Math.round(line.basePriceUsd * qty * (1 - d)) : clientAfterDiscountUsd;
    out.push({
      id: line.id,
      clientUsd,
      clientAfterDiscountUsd,
      partnerFeeUsd: clientAfterDiscountUsd - payoutUsd,
      payoutUsd,
      ownerRole: line.ownerRole,
    });
  }

  const sum = (f: (l: LineResult) => number) => out.reduce((a, l) => a + f(l), 0);
  const subtotalUsd = sum((l) => l.clientUsd);
  const clientTotalUsd = sum((l) => l.clientAfterDiscountUsd);
  return {
    lines: out,
    subtotalUsd,
    discountUsd: subtotalUsd - clientTotalUsd,
    clientTotalUsd,
    partnerFeeUsd: sum((l) => l.partnerFeeUsd),
    studioInvoiceUsd: sum((l) => (l.ownerRole === "studio" ? l.payoutUsd : 0)),
    partnerTeamUsd: sum((l) => (l.ownerRole === "partner" ? l.payoutUsd : 0)),
  };
}

export function feePctFor(tier: "standard" | "higher", s: { feeStandardPct: string | number; feeHigherPct: string | number }) {
  return Number(tier === "higher" ? s.feeHigherPct : s.feeStandardPct);
}

export function usd(n: number): string {
  return new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 }).format(n);
}

export function gbp(n: number): string {
  return new Intl.NumberFormat("en-GB", { style: "currency", currency: "GBP", maximumFractionDigits: 0 }).format(n);
}
