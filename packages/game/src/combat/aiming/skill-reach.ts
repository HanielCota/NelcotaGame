import type { GroundPoint } from "../../geometry/shapes";
import { moveBody } from "../../movement/body";
import type { Command } from "../../players/command";
import { hasFullPower, type Player } from "../../players/player";
import { STEP_SECONDS, stepsIn } from "../../time";
import { FALLING_SWORD } from "../falling-sword";
import { type Foe, gapToWay } from "../foe";
import { speedOf } from "../pace";
import { DASH, SKY_SWORD } from "../skills";
import { WIND, windWay } from "../whirlwind";
import { aimSkill, aimSkySword } from "./aim";

/** The skills that go to a place, which a person may want to see before using them. */
export const AIMED_SKILLS = ["whirlwind", "dash", "skySword"] as const;

export type AimedSkill = (typeof AIMED_SKILLS)[number];

/** Everything that a skill would touch if it started now: a way on the ground with round ends. */
export interface SkillReach {
  readonly skill: AimedSkill;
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

type Caller = Pick<Player, "x" | "z" | "heading" | "waits" | "power">;
type Way = Pick<SkillReach, "from" | "to" | "halfWidth" | "core" | "farthest">;

/** Runs the same steps as the real dash, so a wall stops both at the same place. */
function dashEnd(from: GroundPoint, heading: number): GroundPoint {
  let spot = from;

  for (let steps = stepsIn(DASH.leavesAt); steps < stepsIn(DASH.stopsAt); steps += 1) {
    const meters = speedOf({ kind: "dash", steps, from }) * STEP_SECONDS;

    spot = moveBody(spot, { x: Math.sin(heading) * meters, z: Math.cos(heading) * meters });
  }

  return spot;
}

function wayOf(caller: Caller, skill: AimedSkill, command: Command, foes: readonly Foe[]): Way {
  const from = { x: caller.x, z: caller.z };

  switch (skill) {
    case "dash":
      return {
        from,
        to: dashEnd(from, aimSkill(caller, command, foes)),
        halfWidth: DASH.halfWidth,
        core: 0,
        farthest: null,
      };
    case "whirlwind":
      return {
        ...windWay(from, aimSkill(caller, command, foes)),
        halfWidth: WIND.reach,
        core: 0,
        farthest: null,
      };
    case "skySword": {
      const target = aimSkySword(caller, command, foes);

      return {
        from: target,
        to: target,
        halfWidth: FALLING_SWORD.reach,
        core: FALLING_SWORD.coreRadius,
        farthest: SKY_SWORD.farthest,
      };
    }
  }
}

/** What a skill would touch if it started now. It uses the aim of the real one, and changes nothing. */
export function reachOfSkill(
  caller: Caller,
  skill: AimedSkill,
  command: Command,
  foes: readonly Foe[],
): SkillReach {
  const way = wayOf(caller, skill, command, foes);

  return {
    skill,
    isReady: skill === "skySword" ? hasFullPower(caller) : caller.waits[skill] === 0,
    ...way,
    foes: foes
      .filter((foe) => gapToWay(way.from, way.to, foe) <= way.halfWidth)
      .map(({ id }) => id),
  };
}
