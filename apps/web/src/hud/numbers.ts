const AMOUNTS = new Intl.NumberFormat("pt-BR");

/** A whole number as the player reads it, such as 1.240. */
export function describeAmount(amount: number): string {
  return AMOUNTS.format(amount);
}
