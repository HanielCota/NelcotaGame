import { canFloat } from "../../../enemies/blows";
import { isEnemy, type Perch } from "../../../enemies/enemy";
import { feetOf } from "../../../enemies/mind/walk";
import { lerp, smoothstep } from "../../../geometry/blend";
import { type GroundPoint, pointAhead } from "../../../geometry/shapes";
import type { Player } from "../../../players/player";
import { STEP_SECONDS, stepsIn } from "../../../time";
import { type Action, isNow } from "../../action";
import { type Foe, gapTo } from "../../foe";
import type { Strike } from "../../strikes";
import { COLLAPSE, CRUSH } from "../gravity-skills";
import { landingOf } from "./landing";

/** The ones that fall together do not fall one inside the other. */
const SEAT_TURN = 2.4;
const SEAT_METERS = 0.75;

/** Different heights, so that the bodies in the air are seen apart. */
const HOLD_WAVE = 0.6;

/** The big circle, in the place where the wand went up. */
export interface Collapse extends GroundPoint {
  readonly id: string;
  readonly owner: string;
  readonly steps: number;
}

/** Somebody without weight. */
interface Floating extends GroundPoint {
  readonly foe: string;
  readonly hold: number;
  readonly feet: number;
}

/** All of them on their way down. From here on it no longer depends on who threw them. */
interface Crash {
  readonly target: GroundPoint;
  readonly steps: number;
  /** Where each one falls, in the order of who floats. */
  readonly landings: readonly GroundPoint[];
}

/** What only the match has to know about it. */
export interface OpenCollapse extends Collapse {
  readonly floating: readonly Floating[];
  /** Null while he still chooses the place. */
  readonly crash: Crash | null;
}

export function isCollapsing({ action }: Pick<Player, "action">): boolean {
  return action.kind === "collapse" && isNow(action, COLLAPSE.liftsAt);
}

/** Everybody around who may lose the weight. */
export function floatingAround(caster: GroundPoint, foes: readonly Foe[]): Floating[] {
  return foes
    .filter(isEnemy)
    .filter((enemy) => canFloat(enemy) && gapTo(caster, enemy) <= COLLAPSE.reach)
    .map((enemy, index) => ({
      foe: enemy.id,
      x: enemy.x,
      z: enemy.z,
      hold: COLLAPSE.height + Math.sin(index * SEAT_TURN) * HOLD_WAVE,
      feet: feetOf(enemy),
    }));
}

function seatOf(target: GroundPoint, index: number): GroundPoint {
  return pointAhead(target, index * SEAT_TURN, Math.sqrt(index) * SEAT_METERS);
}

/** One step of it, with what its owner does now. Null when he let go of them before the end. */
export function stepCollapse(before: OpenCollapse, action: Action | null): OpenCollapse | null {
  const { floating, crash } = before;
  const collapse = { ...before, steps: before.steps + 1 };

  if (crash !== null) {
    return { ...collapse, crash: { ...crash, steps: crash.steps + 1 } };
  }

  if (action?.kind === "collapse") {
    return collapse;
  }

  if (action?.kind !== "crush") {
    return null;
  }

  const { target, steps } = action;
  const landings = floating.map((one, index) => landingOf(one, seatOf(target, index), one.feet));

  return { ...collapse, crash: { target, steps, landings } };
}

/** Where each one is now: they rise slowly, and fall all at once. */
export function spotsOf({ floating, steps, crash }: OpenCollapse): (Perch & { foe: string })[] {
  const climb = smoothstep(steps * STEP_SECONDS, 0, COLLAPSE.risesFor);
  const share = crash === null ? 0 : Math.min(crash.steps / stepsIn(CRUSH.landsAt), 1) ** 2;

  return floating.map(({ foe, x, z, hold }, index) => {
    const landing = crash?.landings[index] ?? { x, z };

    return {
      foe,
      x: lerp(x, landing.x, share),
      z: lerp(z, landing.z, share),
      height: hold * climb * (1 - share),
    };
  });
}

/** Everybody hits the ground together, and so does who was already under them. */
export function landCrush({ floating, crash }: OpenCollapse, foes: readonly Foe[]): Strike | null {
  if (crash === null || !isNow(crash, CRUSH.landsAt)) {
    return null;
  }

  const { x, z } = crash.target;
  const here = { x, z };
  const thrown = new Set(floating.map(({ foe }) => foe));

  return {
    kind: "collapse",
    from: here,
    to: here,
    hits: foes
      .filter((foe) => thrown.has(foe.id) || gapTo(here, foe) <= CRUSH.reach)
      .map((foe) => ({ foe, damage: CRUSH.damage })),
  };
}
