import type { GroundPoint } from "../../geometry/shapes";
import { moveBody } from "../../movement/body";
import type { Command } from "../../players/command";
import type { HeroKind } from "../../players/hero";
import { hasFullPower, type Player } from "../../players/player";
import { STEP_SECONDS, stepsIn } from "../../time";
import { rainOf, RAINS } from "../bow/arrow-rain";
import { type ArrowKind, ARROWS, arrowWay } from "../bow/arrows";
import { RAIN_SHOT } from "../bow/bow-skills";
import { ICE_VOLLEY } from "../bow/ice-skills";
import { FALLING_SWORD } from "../falling-sword";
import { type Foe, gapToWay } from "../foe";
import { speedOf } from "../pace";
import { DASH, SKY_SWORD } from "../skills";
import { WIND, windWay } from "../whirlwind";
import { aimDash, aimPlace, aimShot, aimSkill } from "./aim";

/** The skills that go to a place, which a person may want to see before using them. */
export const AIMED_SKILLS = ["whirlwind", "dash", "skySword"] as const;

export type AimedSkill = (typeof AIMED_SKILLS)[number];

/** Everything that a skill would touch if it started now: a way on the ground with round ends. */
export interface SkillReach {
  /** The button of the skill. */
  readonly skill: AimedSkill;
  /** What happens there: something runs along the way, a wind stops at its end, or the sky answers. */
  readonly shape: "run" | "wind" | "sky";
  readonly isReady: boolean;
  /** Both ends are the same when it falls on one place. */
  readonly from: GroundPoint;
  readonly to: GroundPoint;
  /** From the way to the border, in meters. */
  readonly halfWidth: number;
  /** Closer than this to the way, it hurts the most. 0 when it is the same everywhere. */
  readonly core: number;
  /** How far from the feet it can be sent, or null when it always goes the same distance. */
  readonly farthest: number | null;
  /** The names of who would be hit. */
  readonly foes: readonly string[];
}

type Caller = Pick<Player, "hero" | "x" | "z" | "heading" | "waits" | "power">;
type Way = Pick<SkillReach, "shape" | "from" | "to" | "halfWidth" | "core" | "farthest">;
type FindWay = (caller: Caller, command: Command, foes: readonly Foe[]) => Way;

/** Runs the same steps as the real dash, so a wall stops both at the same place. */
function dashEnd(from: GroundPoint, heading: number): GroundPoint {
  let spot = from;

  for (let steps = stepsIn(DASH.leavesAt); steps < stepsIn(DASH.stopsAt); steps += 1) {
    const meters = speedOf({ kind: "dash", steps, from }) * STEP_SECONDS;

    spot = moveBody(spot, { x: Math.sin(heading) * meters, z: Math.cos(heading) * meters });
  }

  return spot;
}

function shotWay(kind: ArrowKind, shooter: GroundPoint, heading: number): Way {
  return {
    shape: "run",
    ...arrowWay(shooter, heading, kind),
    halfWidth: ARROWS[kind].halfWidth,
    core: 0,
    farthest: null,
  };
}

/** Where the arrows that go up come down. */
const rainWay: FindWay = (caller, command, foes) => {
  const target = aimPlace(caller, command, foes, RAIN_SHOT.farthest);

  return {
    shape: "sky",
    from: target,
    to: target,
    halfWidth: RAINS[rainOf(caller.hero)].reach,
    core: 0,
    farthest: RAIN_SHOT.farthest,
  };
};

const WAYS: Record<HeroKind, Record<AimedSkill, FindWay>> = {
  swordswoman: {
    dash: ({ x, z, heading }, command, foes) => ({
      shape: "run",
      from: { x, z },
      to: dashEnd({ x, z }, aimDash({ x, z, heading }, command, foes)),
      halfWidth: DASH.halfWidth,
      core: 0,
      farthest: null,
    }),
    whirlwind: (caller, command, foes) => ({
      shape: "wind",
      ...windWay(caller, aimSkill(caller, command, foes)),
      halfWidth: WIND.reach,
      core: 0,
      farthest: null,
    }),
    skySword(caller, command, foes) {
      const target = aimPlace(caller, command, foes, SKY_SWORD.farthest);

      return {
        shape: "sky",
        from: target,
        to: target,
        halfWidth: FALLING_SWORD.reach,
        core: FALLING_SWORD.coreRadius,
        farthest: SKY_SWORD.farthest,
      };
    },
  },
  hunter: {
    dash: (caller, command, foes) => shotWay("leapArrow", caller, aimShot(caller, command, foes)),
    whirlwind: rainWay,
    skySword: (caller, command, foes) =>
      shotWay("sunArrow", caller, aimSkill(caller, command, foes)),
  },
  iceArcher: {
    dash: (caller, command, foes) => ({
      ...shotWay("volleyArrow", caller, aimShot(caller, command, foes)),
      // The arrows open like a fan, and this is its middle.
      halfWidth: ARROWS.volleyArrow.halfWidth + ICE_VOLLEY.spread * (ARROWS.volleyArrow.meters / 2),
    }),
    whirlwind: rainWay,
    skySword: (caller, command, foes) =>
      shotWay("winterArrow", caller, aimSkill(caller, command, foes)),
  },
};

/** What a skill would touch if it started now. It uses the aim of the real one, and changes nothing. */
export function reachOfSkill(
  caller: Caller,
  skill: AimedSkill,
  command: Command,
  foes: readonly Foe[],
): SkillReach {
  const way = WAYS[caller.hero][skill](caller, command, foes);

  return {
    skill,
    isReady: skill === "skySword" ? hasFullPower(caller) : caller.waits[skill] === 0,
    ...way,
    foes: foes
      .filter((foe) => gapToWay(way.from, way.to, foe) <= way.halfWidth)
      .map(({ id }) => id),
  };
}
