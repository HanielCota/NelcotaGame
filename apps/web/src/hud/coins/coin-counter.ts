import { describeAmount } from "../numbers";
import { findPart, setText } from "../page";

/** In the room and in the match. */
const COUNTERS = ["lobby-coins", "coins"] as const;

/** How many coins the person has, which only the server says. Null while nobody is signed in. */
export function showCoins(coins: number | null): void {
  for (const id of COUNTERS) {
    findPart(id).hidden = coins === null;

    if (coins !== null) {
      setText(findPart(`${id}-count`), describeAmount(coins));
    }
  }
}

/** The coins of this phase, which are still lost with it. Whoever opens the menu to leave reads it too. */
export function createPurse(): (coins: number) => void {
  const purse = findPart("purse");
  const count = findPart("purse-count");
  const warning = findPart("menu-purse");
  let shown: number | null = null;

  return (coins) => {
    if (coins === shown) {
      return;
    }

    const amount = describeAmount(coins);

    shown = coins;
    purse.hidden = coins === 0;
    warning.hidden = coins === 0;
    count.textContent = `+${amount}`;
    warning.textContent = `Quem sai agora perde as moedas desta fase: ${amount}.`;
  };
}
