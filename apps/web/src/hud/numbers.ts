const AMOUNTS = new Intl.NumberFormat("pt-BR");

/** A whole number as the player reads it, such as 1.240. */
export function describeAmount(amount: number): string {
  return AMOUNTS.format(amount);
}

const MEASURES = new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 1 });

/** A number that may have a part, such as 4,7. */
export function describeMeasure(measure: number): string {
  return MEASURES.format(measure);
}
