import { isEnemy } from "../../enemies/enemy";
import { type GroundPoint, pointAhead } from "../../geometry/shapes";
import type { Player } from "../../players/player";
import { stepsIn } from "../../time";
import { isNow } from "../action";
import { foesOnWay, type StraightWay, wayToWall } from "../aiming/straight-way";
import type { Foe } from "../foe";
import type { Strike } from "../strikes";
import { TOTAL_ECLIPSE } from "./eclipse-skills";
import { isSealed } from "./moon-seal";

const { firesAt, implodesAt, seconds, secondsPerPulse, pulses } = TOTAL_ECLIPSE;

/** Counted from when the beam leaves. */
const IMPLOSION_STEP = stepsIn(implodesAt) - stepsIn(firesAt);
const BURST_STEP = stepsIn(seconds) - stepsIn(firesAt);
const PULSE_STEPS = stepsIn(secondsPerPulse);

/** A beam that already left. It ends by itself, whatever happens to who called it. */
export interface Eclipse extends StraightWay {
  readonly owner: string;
  readonly steps: number;
  /** The names of whose seals it broke. */
  readonly doomed: readonly string[];
}

/** From the black sun to the first wall, which stops the light. */
export function beamWay(caller: GroundPoint, heading: number): StraightWay {
  const { handMeters, meters } = TOTAL_ECLIPSE;

  return wayToWall(pointAhead(caller, heading, handMeters), heading, meters);
}

/** Who is in the light. */
export function litBy(way: StraightWay, foes: readonly Foe[]): readonly Foe[] {
  return foesOnWay(way, TOTAL_ECLIPSE.halfWidth, foes);
}

/** The beam that leaves in this step, or null. */
export function firedEclipse(owner: string, player: Player): Eclipse | null {
  const { action, heading } = player;

  return action.kind === "totalEclipse" && isNow(action, firesAt)
    ? { owner, ...beamWay(player, heading), steps: 0, doomed: [] }
    : null;
}

export interface EclipseStep {
  /** Null when it is over. */
  readonly eclipse: Eclipse | null;
  readonly strike: Strike | null;
  /** Whose seals turn into small eclipses in this step. */
  readonly caught: readonly string[];
  /** Steps until those eclipses break. */
  readonly burstsIn: number;
}

/** Hurts who is in the light, again and again. */
function pulse(eclipse: Eclipse, foes: readonly Foe[]): EclipseStep {
  const { from, to, steps, doomed } = eclipse;
  const lit = litBy(eclipse, foes);
  const caught = lit.filter(isSealed).map(({ id }) => id);

  return {
    eclipse: { ...eclipse, steps: steps + 1, doomed: [...doomed, ...caught] },
    strike: {
      kind: "eclipseBeam",
      from,
      to,
      hits: lit.map((foe) => ({ foe, damage: TOTAL_ECLIPSE.damage })),
    },
    caught,
    burstsIn: BURST_STEP - steps,
  };
}

/** Every seal that the beam touched breaks at once, wherever its owner is now. */
function burst({ from, doomed }: Eclipse, foes: readonly Foe[]): Strike | null {
  const hits = foes
    .filter((foe) => isEnemy(foe) && doomed.includes(foe.id))
    .map((foe) => ({ foe, damage: TOTAL_ECLIPSE.burstDamage }));

  return hits.length === 0 ? null : { kind: "eclipseBurst", from, to: from, hits };
}

/** Moves the beam by one step. Without its caller there is no more light, and only the end is left. */
export function stepEclipse(before: Eclipse, isHeld: boolean, foes: readonly Foe[]): EclipseStep {
  const steps = isHeld ? before.steps : Math.max(before.steps, IMPLOSION_STEP);
  const eclipse = { ...before, steps };
  const quiet = { strike: null, caught: [], burstsIn: BURST_STEP - steps };

  if (steps >= BURST_STEP) {
    return { ...quiet, eclipse: null, strike: burst(eclipse, foes) };
  }

  if (steps % PULSE_STEPS === 0 && steps < pulses * PULSE_STEPS) {
    return pulse(eclipse, foes);
  }

  return { ...quiet, eclipse: { ...eclipse, steps: steps + 1 } };
}
