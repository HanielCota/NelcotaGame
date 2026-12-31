import { findPart } from "../page";

export function describeChestnuts(held: number, all: number): string {
  if (held === 0) {
    return `Nenhuma castanha de ${all}`;
  }

  return held === 1 ? `1 castanha de ${all}` : `${held} castanhas de ${all}`;
}

/** One chestnut for each big boss, which gets its color when that boss leaves it. */
export function createChestnutRow(): (held: number) => void {
  const row = findPart("chestnuts");
  const chestnuts = [...row.children];
  let shown: number | null = null;

  return (held) => {
    if (held === shown) {
      return;
    }

    shown = held;
    row.ariaLabel = describeChestnuts(held, chestnuts.length);

    for (const [index, chestnut] of chestnuts.entries()) {
      chestnut.toggleAttribute("data-held", index < held);
    }
  };
}
