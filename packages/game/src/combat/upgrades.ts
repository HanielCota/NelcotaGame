import { blessedWait, type Gifts } from "../blessings/blessings";
import { stepsIn } from "../time";

/** The buttons that get better with coins, each one on its own for each hero. The roll never does. */
export const UPGRADED_MOVES = ["swing", "whirlwind", "dash", "parry", "skySword"] as const;

export type UpgradedMove = (typeof UPGRADED_MOVES)[number];

/** From 0, for who never paid for it, to `TOP_LEVEL`. */
export type Levels = Readonly<Record<UpgradedMove, number>>;

export const NO_LEVELS: Levels = { swing: 0, whirlwind: 0, dash: 0, parry: 0, skySword: 0 };

export const TOP_LEVEL = 5;

/** In hundredths, so that the numbers of the screen come out whole. */
const MORE_DAMAGE = 10;
const LESS_WAIT = 6;

/** The coins of each level, the first one first. A match that is won gives around 1,500. */
const PRICES = [60, 120, 240, 400, 600] as const;

/** The strongest move of each hero costs more. */
const STRONGEST_PRICE = 1.5;

export function damageWith(level: number, damage: number): number {
  return (damage * (100 + MORE_DAMAGE * level)) / 100;
}

/** The seconds until the move is ready again. */
export function waitWith(level: number, seconds: number): number {
  return (seconds * (100 - LESS_WAIT * level)) / 100;
}

/** The same, in steps, for somebody with these levels and gifts. */
export function waitSteps(
  player: { readonly levels: Levels; readonly gifts: Gifts },
  move: UpgradedMove,
  seconds: number,
): number {
  return stepsIn(blessedWait(player, waitWith(player.levels[move], seconds)));
}

/** The coins that this level costs to who has the one before it. Null when it does not exist. */
export function priceOfLevel(move: UpgradedMove, level: number): number | null {
  const price = PRICES[level - 1];

  if (price === undefined) {
    return null;
  }

  return move === "skySword" ? price * STRONGEST_PRICE : price;
}
