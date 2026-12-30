import { headingTo } from "../../geometry/shapes";
import type { Player } from "../../players/player";
import { stepsIn } from "../../time";
import { isNow, isPast } from "../action";
import { type Foe, gapTo } from "../foe";
import type { Deflection } from "../parry";
import { COMBO_SECONDS } from "../skills";
import type { Strike } from "../strikes";
import type { BowAction } from "./bow-action";
import { BLOCK } from "./bow-skills";

/** The shot after a guard that worked is already the strongest one. */
const STRONGEST_SHOT = 2;

/** Nothing hurts until the body stands again after the push. */
const SAFE_SECONDS_AFTER = 0.2;

/** Holds a blow that arrived. Returns null for a guard that is already holding one, or came too late. */
export function holdBlow(
  player: Player,
  action: Extract<BowAction, { kind: "block" }>,
  foe: Foe,
): Deflection | null {
  if (action.foe !== null || isPast(action, BLOCK.windowSeconds)) {
    return null;
  }

  const isPerfect = !isPast(action, BLOCK.perfectSeconds);

  return {
    isPerfect,
    player: {
      ...player,
      heading: headingTo(player, foe),
      action: { ...action, foe: foe.id, isPerfect },
      waits: { ...player.waits, parry: stepsIn(BLOCK.waitAfterBlow) },
      safeSteps: Math.max(player.safeSteps, stepsIn(BLOCK.seconds + SAFE_SECONDS_AFTER)),
      combo: { next: STRONGEST_SHOT, steps: stepsIn(BLOCK.seconds + COMBO_SECONDS) },
    },
  };
}

/** The push that gives a blow back, in the step when the bow opens. */
export function landShove(
  { action, x, z }: Player,
  foes: readonly Foe[],
  blowDamage: number,
): Strike | null {
  if (action.kind !== "block" || action.foe === null || !isNow(action, BLOCK.pushesAt)) {
    return null;
  }

  const here = { x, z };
  const damage = action.isPerfect
    ? BLOCK.perfectDamage + blowDamage * BLOCK.perfectReturnedShare
    : BLOCK.damage + blowDamage * BLOCK.returnedShare;

  // Who gave the blow always takes the answer, even from far.
  return {
    kind: "shove",
    from: here,
    to: here,
    hits: foes
      .filter((foe) => foe.id === action.foe || gapTo(here, foe) <= BLOCK.reach)
      .map((foe) => ({ foe, damage })),
  };
}
