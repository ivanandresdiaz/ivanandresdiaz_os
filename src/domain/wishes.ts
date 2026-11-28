/**
 * Wishes (Ronda 63): what Ivan wants to buy, at its estimated price in pesos.
 * A waiting room for wants, not a shopping list: the open total is shown next
 * to what is saved, and letting one go is money not spent.
 */

export const MAX_WISH_NAME = 120;
export const MAX_WISH_NOTE = 500;

/** Waiting, bought (final) or let go (Q4, Q9, Q14). */
export type WishState = "open" | "bought" | "letGo";

export function wishState(wish: { boughtOn: string | null; letGoAt: Date | string | null }): WishState {
  if (wish.boughtOn) return "bought";
  return wish.letGoAt ? "letGo" : "open";
}

/** What the open Wishes add up to, and what letting the others go kept unspent (Q5, Q9). */
export function wishTotals(wishes: { state: WishState; price: number }[]): { open: number; notSpent: number } {
  let open = 0;
  let notSpent = 0;
  for (const w of wishes) {
    if (w.state === "open") open += w.price;
    else if (w.state === "letGo") notSpent += w.price;
  }
  return { open, notSpent };
}

/** The open total as a share of what is in the Savings Accounts today (Q7); null with nothing saved. */
export function savingsShare(total: number, inSavings: number): number | null {
  return inSavings > 0 ? total / inSavings : null;
}
