import { isEnemy } from "../../enemies/enemy";
import { type GroundPoint, headingTo, metersBetween, pointAhead } from "../../geometry/shapes";
import { stopsArrow } from "../../movement/solids";
import type { Player } from "../../players/player";
import { stepsIn } from "../../time";
import { isNow } from "../action";
import { type Foe, gapToWay } from "../foe";
import type { Strike } from "../strikes";
import { TOTAL_ECLIPSE } from "./eclipse-skills";
import { isSealed } from "./moon-seal";

const { firesAt, implodesAt, seconds, secondsPerPulse, pulses } = TOTAL_ECLIPSE;

/** Counted from when the beam leaves. */
const IMPLOSION_STEP = stepsIn(implodesAt) - stepsIn(firesAt);
const BURST_STEP = stepsIn(seconds) - stepsIn(firesAt);
const PULSE_STEPS = stepsIn(secondsPerPulse);

/** How often the beam looks for a wall. */
const LOOK_METERS = 0.1;

/** A beam that already left. It ends by itself, whatever happens to who called it. */
export interface Eclipse {
  readonly owner: string;
  readonly from: GroundPoint;
  readonly to: GroundPoint;
  readonly steps: number;
  /** The names of whose seals it broke. */
  readonly doomed: readonly string[];
}

/** From the black sun to the first wall, which stops the light. */
export function beamWay(
  caller: GroundPoint,
  heading: number,
): { from: GroundPoint; to: GroundPoint } {
  const from = pointAhead(caller, heading, TOTAL_ECLIPSE.handMeters);
  let to = from;

  for (let meters = 0; meters < TOTAL_ECLIPSE.meters && !stopsArrow(to); meters += LOOK_METERS) {
    to = pointAhead(to, heading, LOOK_METERS);
  }

  return { from, to };
}

/** Who is in the light. Nobody behind the wall that stops it is, not even right behind. */
export function litBy(
  { from, to }: Pick<Eclipse, "from" | "to">,
  foes: readonly Foe[],
): readonly Foe[] {
  const heading = headingTo(from, to);
  const length = metersBetween(from, to);

  return foes.filter((foe) => {
    const ahead = (foe.x - from.x) * Math.sin(heading) + (foe.z - from.z) * Math.cos(heading);

    return ahead - foe.radius <= length && gapToWay(from, to, foe) <= TOTAL_ECLIPSE.halfWidth;
  });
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
