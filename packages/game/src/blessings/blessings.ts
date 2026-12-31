/** What a defeated boss may give to somebody. It lasts until the end of the match. */
export const BLESSINGS = [
  "fury",
  "luck",
  "embers",
  "thunder",
  "bark",
  "sap",
  "breeze",
  "breath",
  "haste",
  "star",
] as const;

export type Blessing = (typeof BLESSINGS)[number];

/** Taking the same one again makes it stronger, up to here. */
export const TOP_BLESSING = 3;

/** What each blessing gives at each level. Two levels give twice as much. */
export const BLESSING_NUMBERS = {
  /** More damage, in hundredths. */
  fury: { percent: 12 },
  /** The chance of a blow that hurts twice as much, in hundredths. */
  luck: { percent: 8, times: 2 },
  /** Who takes a blow burns. Another blow starts the fire again, and never adds a second one. */
  embers: { damage: 4, everySeconds: 0.5, seconds: 3 },
  /** Lightning falls on who takes this blow, and on who is around. */
  thunder: { damage: 25, everyBlows: 6, reach: 2.6 },
  /** Less damage from every blow, in hundredths. */
  bark: { percent: 8 },
  /** Health for each enemy that takes the last blow. */
  sap: { health: 3 },
  /** Faster feet, in hundredths. */
  breeze: { percent: 6 },
  /** The stamina comes back faster, in hundredths. */
  breath: { percent: 25 },
  /** Shorter waits, in hundredths. */
  haste: { percent: 8 },
  /** Each blow fills more of the strongest move, in hundredths. */
  star: { percent: 20 },
} as const satisfies Record<Blessing, object>;

type ShareBlessing = "fury" | "luck" | "bark" | "breeze" | "breath" | "haste" | "star";

/** What somebody received in this match. */
export interface Gifts {
  /** In the order that they came. The same one again is its next level. */
  readonly taken: readonly Blessing[];
  /** The ones to choose from now. Empty when there is nothing to choose. */
  readonly offer: readonly Blessing[];
  /** How many more choices wait behind this one. */
  readonly owed: number;
}

export const NO_GIFTS: Gifts = { taken: [], offer: [], owed: 0 };

interface Gifted {
  readonly gifts: Gifts;
}

export function levelIn({ taken }: Pick<Gifts, "taken">, blessing: Blessing): number {
  return taken.filter((one) => one === blessing).length;
}

export function blessingOf({ gifts }: Gifted, blessing: Blessing): number {
  return levelIn(gifts, blessing);
}

/** From 0, for who does not have it. */
export function shareOf(player: Gifted, blessing: ShareBlessing): number {
  return (blessingOf(player, blessing) * BLESSING_NUMBERS[blessing].percent) / 100;
}

/** The damage of a blow of somebody. Nobody draws lots for who has no luck to try. */
export function blessedDamage(player: Gifted, damage: number, chance: () => number): number {
  const luck = shareOf(player, "luck");
  const times = luck > 0 && chance() < luck ? BLESSING_NUMBERS.luck.times : 1;

  return damage * (1 + shareOf(player, "fury")) * times;
}

/** The damage that somebody takes from a blow. */
export function softenedDamage(player: Gifted, damage: number): number {
  return damage * (1 - shareOf(player, "bark"));
}

/**
 * Always a whole number, as the power is. What comes little by little says how much came before, or
 * each small part would lose its own fraction.
 */
export function blessedPower(player: Gifted, power: number, before = 0): number {
  const share = 1 + shareOf(player, "star");

  return Math.round((before + power) * share) - Math.round(before * share);
}

/** The seconds of a wait, for who has quicker hands. */
export function blessedWait(player: Gifted, seconds: number): number {
  return seconds * (1 - shareOf(player, "haste"));
}
