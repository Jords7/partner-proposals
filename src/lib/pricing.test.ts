import { describe, expect, it } from "vitest";
import { clientUnitPrice, priceLines } from "./pricing";

const gross15 = { feePct: 15, method: "gross_up" as const };
const gross20 = { feePct: 20, method: "gross_up" as const };

describe("clientUnitPrice", () => {
  it("grosses up $10,000 at 15% to $11,765", () => {
    expect(clientUnitPrice(10000, true, gross15)).toBe(11765);
  });
  it("grosses up $10,000 at 20% to $12,500", () => {
    expect(clientUnitPrice(10000, true, gross20)).toBe(12500);
  });
  it("adds on top when the method is on_top", () => {
    expect(clientUnitPrice(10000, true, { feePct: 15, method: "on_top" })).toBe(11500);
  });
  it("leaves lines without the fee at base", () => {
    expect(clientUnitPrice(2000, false, gross15)).toBe(2000);
  });
  it("rejects a fee of 100% or more", () => {
    expect(() => clientUnitPrice(1, true, { feePct: 100, method: "gross_up" })).toThrow();
  });
});

describe("priceLines", () => {
  it("splits a single studio line the way the plan's worked example does", () => {
    const t = priceLines(
      [{ id: "a", basePriceUsd: 10000, quantity: 1, feeApplies: true, ownerRole: "studio" }],
      gross15,
    );
    expect(t.clientTotalUsd).toBe(11765);
    expect(t.partnerFeeUsd).toBe(1765);
    expect(t.studioInvoiceUsd).toBe(10000);
  });

  it("pays the studio its exact base across several lines", () => {
    const t = priceLines(
      [
        { id: "a", basePriceUsd: 5150, quantity: 1, feeApplies: true, ownerRole: "studio" },
        { id: "b", basePriceUsd: 2570, quantity: 4, feeApplies: true, ownerRole: "studio" },
      ],
      gross15,
    );
    expect(t.studioInvoiceUsd).toBe(15430);
    expect(t.clientTotalUsd).toBe(6059 + 12096);
  });

  it("keeps client total equal to fee plus payouts", () => {
    const t = priceLines(
      [
        { id: "a", basePriceUsd: 3840, quantity: 2, feeApplies: true, ownerRole: "studio" },
        { id: "b", basePriceUsd: 1500, quantity: 1, feeApplies: false, ownerRole: "partner" },
        { id: "c", basePriceUsd: 700, quantity: 3, feeApplies: true, ownerRole: "partner" },
      ],
      gross20,
      7.5,
    );
    expect(t.partnerFeeUsd + t.studioInvoiceUsd + t.partnerTeamUsd).toBe(t.clientTotalUsd);
    expect(t.subtotalUsd - t.discountUsd).toBe(t.clientTotalUsd);
  });

  it("leaves optional lines out unless the client picks them", () => {
    const lines = [
      { id: "a", basePriceUsd: 1000, quantity: 1, feeApplies: false, ownerRole: "studio" as const },
      { id: "b", basePriceUsd: 500, quantity: 1, feeApplies: false, ownerRole: "studio" as const, optional: true },
    ];
    expect(priceLines(lines, gross15).clientTotalUsd).toBe(1000);
    expect(priceLines(lines, gross15, 0, new Set(["a", "b"])).clientTotalUsd).toBe(1500);
  });

  it("applies a discount to the client price and shrinks the payout with it", () => {
    const t = priceLines(
      [{ id: "a", basePriceUsd: 10000, quantity: 1, feeApplies: true, ownerRole: "studio" }],
      gross15,
      10,
    );
    expect(t.clientTotalUsd).toBe(10589);
    expect(t.partnerFeeUsd).toBe(1589);
    expect(t.studioInvoiceUsd).toBe(9000);
  });
});
