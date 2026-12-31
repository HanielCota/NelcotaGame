import type { Phase } from "../phase";
import type { EnemyKind } from "./traits";

/** The coins of each enemy in the first phase. */
const PRIZES: Readonly<Record<EnemyKind, number>> = {
  cashew: 2,
  greenNut: 3,
  bombCashew: 4,
  rollerCashew: 4,
  thornNut: 4,
  shieldCashew: 5,
  healerNut: 6,
  mudCashew: 25,
  stoneCashew: 30,
  queenNut: 30,
  goldCashew: 40,
  kingCashew: 100,
  crabCashew: 35,
  cactusCashew: 40,
  coconutKing: 110,
  fireSerpent: 130,
  cajuBravo: 150,
};

/**
 * The coins that each person of the match receives for a defeat, as many times as the number of
 * the phase. Everybody gets the same, so friends never fight for the last blow.
 */
export function prizeOf(enemy: EnemyKind, phase: Phase): number {
  return PRIZES[enemy] * phase;
}
