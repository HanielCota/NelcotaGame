import { canFloat } from "../../../enemies/blows";
import { isBossFoe } from "../../../enemies/bosses";
import { type Enemy, isEnemy, type Perch } from "../../../enemies/enemy";
import { feetOf } from "../../../enemies/mind/walk";
import { lerp, smoothstep } from "../../../geometry/blend";
import { type GroundPoint, pointAhead } from "../../../geometry/shapes";
import type { Player } from "../../../players/player";
import { STEP_SECONDS, stepsIn } from "../../../time";
import { type Action, isNow } from "../../action";
import { type Foe, gapTo } from "../../foe";
import type { Strike } from "../../strikes";
import { COLLAPSE, CRUSH, GLIDE } from "../gravity-skills";
import { glide, roamOf } from "./carried";
import { landingOf } from "./landing";

/** Around the pointer, each one has its own place. The first one, which is the biggest, is the middle. */
const SEAT_TURN = 2.4;
const SEAT_METERS = 0.95;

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
  /** As it was on the ground, for its feet and its home. */
  readonly body: Enemy;
  readonly hold: number;
  /** From the pointer to its own place in the air. */
  readonly seat: GroundPoint;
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

/** Everybody around who may lose the weight, bosses too. */
export function floatingAround(caster: GroundPoint, foes: readonly Foe[]): Floating[] {
  return foes
    .filter(isEnemy)
    .filter((enemy) => canFloat(enemy) && gapTo(caster, enemy) <= COLLAPSE.reach)
    .toSorted((one, other) => other.radius - one.radius)
    .map((enemy, index, all) => ({
      foe: enemy.id,
      body: enemy,
      x: enemy.x,
      z: enemy.z,
      hold: COLLAPSE.height + Math.sin(index * SEAT_TURN) * HOLD_WAVE,
      seat: pointAhead(
        { x: 0, z: 0 },
        index * SEAT_TURN,
        index === 0 ? 0 : Math.sqrt(index) * SEAT_METERS + (all[0]?.radius ?? 0),
      ),
    }));
}

function placeIn(target: GroundPoint, { seat, body }: Floating): GroundPoint {
  return roamOf(body, { x: target.x + seat.x, z: target.z + seat.z });
}

/** One step of it, with what its owner does now. Null when he let go of them before the end. */
export function stepCollapse(before: OpenCollapse, action: Action | null): OpenCollapse | null {
  const { floating, crash } = before;
  const collapse = { ...before, steps: before.steps + 1 };

  if (crash !== null) {
    return { ...collapse, crash: { ...crash, steps: crash.steps + 1 } };
  }

  if (action?.kind === "collapse") {
    return {
      ...collapse,
      floating: floating.map((one) => ({
        ...one,
        ...glide(one, placeIn(action.target, one), isBossFoe(one.body) ? GLIDE.boss : GLIDE.light),
      })),
    };
  }

  if (action?.kind !== "crush") {
    return null;
  }

  const { target, steps } = action;
  const landings = floating.map(
    (one) => landingOf(one, placeIn(target, one), feetOf(one.body)).place,
  );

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
