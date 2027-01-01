/** The two sides of each pair never come together: who takes one never sees the other in this match. */
export const BLESSING_PAIRS = [
  ["thunder", "embers"],
  ["fury", "bark"],
  ["breeze", "breath"],
  ["haste", "sap"],
  ["tumble", "jerkin"],
  ["coffee", "harvest"],
] as const;

/** What a defeated boss may give to somebody. It lasts until the end of the match. */
export const BLESSINGS = BLESSING_PAIRS.flat();

export type Blessing = (typeof BLESSINGS)[number];

/** Taking the same one again makes it stronger, up to here. */
export const TOP_BLESSING = 5;

/** What each blessing gives at each level. Two levels give twice as much. */
export const BLESSING_NUMBERS = {
  /** More damage, in hundredths. */
  fury: { percent: 7 },
  /** Who takes a blow burns. Another blow starts the fire again, and never adds a second one. */
  embers: { damage: 1, everySeconds: 0.5, seconds: 3 },
  /** Lightning falls on who takes this blow, and on who is around. */
  thunder: { damage: 8, everyBlows: 10, reach: 2.6 },
  /** Less damage from every blow, in hundredths. */
  bark: { percent: 5 },
  /** Health for each enemy that takes the last blow. */
  sap: { health: 2 },
  /** Faster feet, in hundredths. */
  breeze: { percent: 4 },
  /** The stamina comes back faster, in hundredths. */
  breath: { percent: 15 },
  /** Shorter waits, in hundredths. */
  haste: { percent: 5 },
  /** Longer rolls, in hundredths. */
  tumble: { percent: 6 },
  /** It takes a whole blow, and then waits. The first level waits this long, and each other one less. */
  jerkin: { waitSeconds: 90, lessSeconds: 10 },
  /** More health from each heart that somebody takes. */
  coffee: { health: 5 },
  /** More chance of a heart from who takes the last blow, in hundredths. */
  harvest: { percent: 2 },
} as const satisfies Record<Blessing, object>;

type ShareBlessing = "fury" | "bark" | "breeze" | "breath" | "haste" | "tumble" | "harvest";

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

/** The damage of a blow of somebody. */
export function blessedDamage(player: Gifted, damage: number): number {
  return damage * (1 + shareOf(player, "fury"));
}

/** The damage that somebody takes from a blow. */
export function softenedDamage(player: Gifted, damage: number): number {
  return damage * (1 - shareOf(player, "bark"));
}

/** The seconds of a wait, for who has quicker hands. */
export function blessedWait(player: Gifted, seconds: number): number {
  return seconds * (1 - shareOf(player, "haste"));
}

/** The seconds until the jerkin takes another blow, from its first level. */
export function jerkinWait(level: number): number {
  const { waitSeconds, lessSeconds } = BLESSING_NUMBERS.jerkin;

  return waitSeconds - lessSeconds * (level - 1);
}
