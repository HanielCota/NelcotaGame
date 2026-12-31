import type { GroundPoint } from "../../geometry/shapes";
import type { Player } from "../../players/player";
import { stepsIn } from "../../time";
import { isNow } from "../action";
import { damageFromCore } from "../called/falling-sword";
import { type Foe, gapTo } from "../foe";
import type { Strike } from "../strikes";
import { METEOR_CALL } from "./bonfire-skills";

/** The rock that answers the staff, counted from the call, and the lava that it leaves. */
export const LAVA_METEOR = {
  landsAt: 0.7,
  /** Hurts who is this close to where it lands. The lava covers the same ground. */
  reach: 4,
  /** Who is under the rock takes everything. From here to the edge the blow gets weaker. */
  coreRadius: 1.4,
  coreDamage: 110,
  edgeDamage: 55,
  drops: 8,
  secondsPerDrop: 0.5,
  /** What each drop takes from who stands in the lava. */
  lavaDamage: 6,
  /** The lava turns to stone, and does nothing anymore. */
  coolsFor: 0.8,
} as const;

const LANDING_STEP = stepsIn(LAVA_METEOR.landsAt);
const DROP_STEPS = stepsIn(LAVA_METEOR.secondsPerDrop);
const LAST_DROP = LANDING_STEP + LAVA_METEOR.drops * DROP_STEPS;
const LAST_STEP = LAST_DROP + stepsIn(LAVA_METEOR.coolsFor);

export interface LavaMeteor extends GroundPoint {
  readonly id: string;
  /** Who called it. */
  readonly owner: string;
  readonly steps: number;
}

/** Where the rock that the staff calls in this step will land, or null. */
export function calledMeteor({ action }: Pick<Player, "action">): GroundPoint | null {
  return action.kind === "meteorCall" && isNow(action, METEOR_CALL.callsAt) ? action.target : null;
}

/** Null when it is over. */
export function stepLavaMeteor(meteor: LavaMeteor): LavaMeteor | null {
  const steps = meteor.steps + 1;

  return steps >= LAST_STEP ? null : { ...meteor, steps };
}

function isDropping(steps: number): boolean {
  return steps > LANDING_STEP && steps <= LAST_DROP && (steps - LANDING_STEP) % DROP_STEPS === 0;
}

/** The blow of the rock, or a drop of the lava, even when nobody is there. */
export function landLavaMeteor(meteor: LavaMeteor, foes: readonly Foe[]): Strike | null {
  const { steps } = meteor;
  const isLanding = steps === LANDING_STEP;

  if (!isLanding && !isDropping(steps)) {
    return null;
  }

  const here = { x: meteor.x, z: meteor.z };

  return {
    kind: isLanding ? "lavaMeteor" : "lava",
    from: here,
    to: here,
    hits: foes
      .map((foe) => ({ foe, gap: gapTo(here, foe) }))
      .filter(({ gap }) => gap <= LAVA_METEOR.reach)
      .map(({ foe, gap }) => ({
        foe,
        damage: isLanding ? damageFromCore(gap, LAVA_METEOR) : LAVA_METEOR.lavaDamage,
      })),
  };
}
