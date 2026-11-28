import { describe, expect, it } from "vitest";
import { savingsShare, wishState, wishTotals } from "./wishes";

describe("Wishes", () => {
  it("is open until bought or let go, and bought wins", () => {
    expect(wishState({ boughtOn: null, letGoAt: null })).toBe("open");
    expect(wishState({ boughtOn: null, letGoAt: new Date() })).toBe("letGo");
    expect(wishState({ boughtOn: "2026-11-28", letGoAt: null })).toBe("bought");
    expect(wishState({ boughtOn: "2026-11-28", letGoAt: new Date() })).toBe("bought");
  });

  it("adds up the open ones and what letting go kept unspent, never the bought ones", () => {
    const totals = wishTotals([
      { state: "open", price: 1_200_000 },
      { state: "open", price: 300_000 },
      { state: "letGo", price: 800_000 },
      { state: "bought", price: 5_000_000 },
    ]);
    expect(totals).toEqual({ open: 1_500_000, notSpent: 800_000 });
  });

  it("compares the open total with the savings, and says nothing with nothing saved", () => {
    expect(savingsShare(3_200_000, 8_000_000)).toBe(0.4);
    expect(savingsShare(3_200_000, 0)).toBeNull();
    expect(savingsShare(3_200_000, -100)).toBeNull();
  });
});
