import { headingTo, metersBetween, pointAhead } from "../../geometry/shapes";
import type { Player } from "../../players/player";
import { isRooted } from "../../players/vitals/ailments";
import { stepsIn } from "../../time";
import { isPast } from "../action";
import type { Foe } from "../foe";
import { COMBO_SECONDS, COUNTER, FINISH, PARRY } from "../skills";

/** Nothing hurts until the body stands again after the answer. */
const SAFE_SECONDS_AFTER = 0.2;

/** Turns a blow that arrived into an answer. Returns null for who was not waiting for it. */
export function deflect(player: Player, foe: Foe): Player | null {
  const { action, x, z } = player;

  if (action.kind !== "parry" || isPast(action, PARRY.windowSeconds)) {
    return null;
  }

  const isPerfect = !isPast(action, PARRY.perfectSeconds);
  const stop = pointAhead(foe, headingTo(player, foe), foe.radius + COUNTER.beyond);
  const seconds = isPerfect ? FINISH.seconds : COUNTER.seconds;

  return {
    ...player,
    heading: headingTo(player, stop),
    action: {
      kind: "counter",
      steps: 0,
      from: { x, z },
      foe: foe.id,
      meters: metersBetween(player, stop),
      isPerfect,
    },
    ailment: isRooted(player) ? null : player.ailment, // the answer tears the thorns
    waits: { ...player.waits, parry: stepsIn(PARRY.waitAfterBlow) },
    safeSteps: Math.max(player.safeSteps, stepsIn(seconds + SAFE_SECONDS_AFTER)),
    combo: { next: 2, steps: stepsIn(seconds + COMBO_SECONDS) },
  };
}
