import { findPart, setText } from "../page";

/** In the room and in the match. */
const COUNTERS = ["lobby-coins", "coins"] as const;

const NUMBERS = new Intl.NumberFormat("pt-BR");

/** How many coins the person has, which only the server says. Null while nobody is signed in. */
export function showCoins(coins: number | null): void {
  for (const id of COUNTERS) {
    findPart(id).hidden = coins === null;

    if (coins !== null) {
      setText(findPart(`${id}-count`), NUMBERS.format(coins));
    }
  }
}
