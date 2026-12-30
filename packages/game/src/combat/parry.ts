import { headingTo, pointAhead } from "../geometry/shapes";
import type { Player } from "../players/player";
import { stepsIn } from "../time";
import { isPast } from "./action";
import { holdBlow } from "./bow/block";
import type { Foe } from "./foe";
import { COMBO_SECONDS, COUNTER, FINISH, PARRY } from "./skills";

/** Nothing hurts until the body stands again after the answer. */
const SAFE_SECONDS_AFTER = 0.2;

/** What a guard made of a blow. */
export interface Deflection {
  readonly player: Player;
  readonly isPerfect: boolean;
}

/** Turns a blow that arrived into an answer. Returns null for who was not waiting for it. */
export function deflect(player: Player, foe: Foe): Deflection | null {
  const { action, x, z } = player;

  if (action.kind === "block") {
    return holdBlow(player, action, foe);
  }

  if (action.kind !== "parry" || isPast(action, PARRY.windowSeconds)) {
    return null;
  }

  const isPerfect = !isPast(action, PARRY.perfectSeconds);
  const stop = pointAhead(foe, headingTo(player, foe), foe.radius + COUNTER.beyond);
  const seconds = isPerfect ? FINISH.seconds : COUNTER.seconds;

  return {
    isPerfect,
    player: {
      ...player,
      heading: headingTo(player, stop),
      action: {
        kind: "counter",
        steps: 0,
        from: { x, z },
        foe: foe.id,
        meters: Math.hypot(stop.x - x, stop.z - z),
        isPerfect,
      },
      waits: { ...player.waits, parry: stepsIn(PARRY.waitAfterBlow) },
      safeSteps: Math.max(player.safeSteps, stepsIn(seconds + SAFE_SECONDS_AFTER)),
      combo: { next: 2, steps: stepsIn(seconds + COMBO_SECONDS) },
    },
  };
}
