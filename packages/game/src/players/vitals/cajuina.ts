import { stepsIn } from "../../time";
import { mostHealthOf, type Player } from "../player";
import { isStatue } from "./ailments";
import { isFallen } from "./health";

/** A drink that somebody buys before the match, and that heals in the middle of the fight. */
export const CAJUINA = {
  price: 60,
  heals: 40,
  /** Until the next one. */
  waitSeconds: 20,
  /** How many fit in the bag. */
  most: 3,
} as const;

/** The player after a drink, or the same one when they have none, do not need it or have to wait. */
export function drinkCajuina(player: Player): Player {
  const { drinks, waits, health } = player;
  const most = mostHealthOf(player);
  const isUnable = isFallen(player) || isStatue(player);

  if (drinks < 1 || waits.drink > 0 || health >= most || isUnable) {
    return player;
  }

  return {
    ...player,
    drinks: drinks - 1,
    health: Math.min(health + CAJUINA.heals, most),
    waits: { ...waits, drink: stepsIn(CAJUINA.waitSeconds) },
  };
}
