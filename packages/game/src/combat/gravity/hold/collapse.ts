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
  /** Where it falls. Null while he still chooses. */
  readonly landing: GroundPoint | null;
}

/** What only the match has to know about it. */
export interface OpenCollapse extends Collapse {
  readonly floating: readonly Floating[];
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
      landing: null,
    }));
}

function seatOf(target: GroundPoint, index: number): GroundPoint {
  return pointAhead(target, index * SEAT_TURN, Math.sqrt(index) * SEAT_METERS);
}

/** One step of it, with what its owner does now. Null when nobody holds them anymore. */
export function stepCollapse(before: OpenCollapse, action: Action | null): OpenCollapse | null {
  const collapse = { ...before, steps: before.steps + 1 };

  if (action?.kind === "collapse") {
    return collapse;
  }

  if (action?.kind !== "crush") {
    return null;
  }

  return {
    ...collapse,
    floating: collapse.floating.map((one, index) => ({
      ...one,
      landing: one.landing ?? landingOf(one, seatOf(action.target, index), one.feet),
    })),
  };
}

/** Where somebody is now: they rise slowly, and fall all at once. */
export function spotOf(floating: Floating, { steps }: Collapse, action: Action | null): Perch {
  const { x, z, hold, landing } = floating;
  const height = hold * smoothstep(steps * STEP_SECONDS, 0, COLLAPSE.risesFor);

  if (landing === null || action?.kind !== "crush") {
    return { x, z, height };
  }

  const share = Math.min(action.steps / stepsIn(CRUSH.landsAt), 1) ** 2;

  return {
    x: lerp(x, landing.x, share),
    z: lerp(z, landing.z, share),
    height: height * (1 - share),
  };
}

/** Everybody hits the ground together, and so does who was already under them. */
export function landCrush(
  { floating }: OpenCollapse,
  action: Action | null,
  foes: readonly Foe[],
): Strike | null {
  if (action?.kind !== "crush" || !isNow(action, CRUSH.landsAt)) {
    return null;
  }

  const { x, z } = action.target;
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
