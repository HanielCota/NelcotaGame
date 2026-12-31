import type { GroundPoint } from "../../geometry/shapes";
import { moveBody } from "../../movement/body";
import type { Command } from "../../players/command";
import type { HeroKind } from "../../players/hero";
import { hasFullPower, type Player } from "../../players/player";
import { STEP_SECONDS, stepsIn } from "../../time";
import type { ActiveAction } from "../action";
import { BAT_POUNCE, NIGHTFALL } from "../axe/axe-skills";
import { pounceMeters } from "../axe/axe-starts";
import { THROWN_AXE, throwWay } from "../axe/thrown-axe";
import { FLAME_LANE, HEARTH_CALL, METEOR_CALL } from "../bonfire/bonfire-skills";
import { laneWay } from "../bonfire/flame-lane";
import { HEARTH } from "../bonfire/hearth";
import { LAVA_METEOR } from "../bonfire/lava-meteor";
import { type ArrowKind, ARROWS } from "../bow/arrow-kinds";
import { ICE_RAIN } from "../bow/arrow-rain";
import { arrowWay } from "../bow/arrows";
import { RAIN_SHOT } from "../bow/bow-skills";
import { ICE_VOLLEY } from "../bow/ice-skills";
import { FALLING_SWORD } from "../called/falling-sword";
import { WIND, windWay } from "../called/whirlwind";
import { sealedInSight } from "../eclipse/crystals";
import { CONSTELLATION, SEAL_CALL, TOTAL_ECLIPSE } from "../eclipse/eclipse-skills";
import { LUNAR_FIELD } from "../eclipse/lunar-field";
import { beamWay, litBy } from "../eclipse/total-eclipse";
import { JAGUAR } from "../engraving/beasts/jaguar";
import { OX } from "../engraving/beasts/ox";
import { PEACOCK_PAGE } from "../engraving/beasts/peacock-page";
import { JAGUAR_CALL, OX_RIDE, PEACOCK_CALL } from "../engraving/engraving-skills";
import { type Foe, gapToWay } from "../foe";
import { dashReach, strongestReach, whirlwindReach } from "../leaves/leaf-reach";
import { speedOf } from "../pace";
import { DASH, SKY_SWORD } from "../skills";
import { daggerReach, judgementReach, topReach } from "../storm/storm-reach";
import { aimDash, aimFoe, aimPlace, aimShot, aimSkill, headingTowards } from "./aim";
import { followLock } from "./lock";
import { foesOnWay, wayToWall } from "./straight-way";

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

type Caller = Pick<Player, "hero" | "x" | "z" | "heading" | "waits" | "power" | "form" | "storm">;

interface Way extends Pick<
  SkillReach,
  "shape" | "from" | "to" | "halfWidth" | "core" | "farthest"
> {
  /** Who it gets to, when it is not everybody on the way. */
  readonly caught?: readonly Foe[];
}

type FindWay = (caller: Caller, command: Command, foes: readonly Foe[]) => Way;

/** Runs the same steps as the real move, so a wall stops both at the same place. */
function runEnd(
  move: Extract<ActiveAction, { from: GroundPoint }>,
  heading: number,
  stopsAt: number,
): GroundPoint {
  let spot = move.from;

  for (let steps = 0; steps < stepsIn(stopsAt); steps += 1) {
    const meters = speedOf({ ...move, steps }) * STEP_SECONDS;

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

/** A circle on the place where somebody aims. What falls there may hurt more in its middle. */
function placeWay(halfWidth: number, farthest: number, core = 0): FindWay {
  return (caller, command, foes) => {
    const target = aimPlace(caller, command, foes, farthest);

    return { shape: "sky", from: target, to: target, halfWidth, core, farthest };
  };
}

/** The crystals go to who has a seal, or open like a fan when nobody has. */
const crystalWay: FindWay = (caller, command, foes) => {
  const target = aimPlace(caller, command, foes, CONSTELLATION.sight);
  const heading = headingTowards(caller, target) ?? caller.heading;
  const { halfWidth, meters } = ARROWS.starCrystal;
  const sealed = sealedInSight(caller, target, foes).slice(0, CONSTELLATION.crystals);
  const way = {
    ...shotWay("starCrystal", caller, heading),
    halfWidth: halfWidth + CONSTELLATION.spread * (meters / 2),
  };

  return sealed.length === 0 ? way : { ...way, caught: sealed };
};

/** A circle around the feet of who calls it. */
function aroundWay(halfWidth: number): FindWay {
  return ({ x, z }) => ({
    shape: "sky",
    from: { x, z },
    to: { x, z },
    halfWidth,
    core: 0,
    farthest: null,
  });
}

/** Who the jaguar would jump on, or the place where it would fall. */
const jaguarWay: FindWay = (caller, command, foes) => {
  const foe = aimFoe(caller, command, foes, JAGUAR_CALL.sight);
  const way = placeWay(JAGUAR.reach, JAGUAR_CALL.farthest)(caller, command, foes);

  if (foe === undefined) {
    return way;
  }

  const place = { x: foe.x, z: foe.z };

  return { ...way, from: place, to: place, farthest: JAGUAR_CALL.sight, caught: [foe] };
};

/** The whole ride of who never turns the ox. */
const rideWay: FindWay = (caller, command, foes) => {
  const here = { x: caller.x, z: caller.z };
  const meters = OX_RIDE.metersPerSecond * OX_RIDE.seconds;

  return {
    shape: "run",
    ...wayToWall(here, aimDash(caller, command, foes), meters),
    halfWidth: OX.halfWidth,
    core: 0,
    farthest: null,
  };
};

const WAYS: Record<HeroKind, Record<AimedSkill, FindWay>> = {
  swordswoman: {
    dash: ({ x, z, heading }, command, foes) => ({
      shape: "run",
      from: { x, z },
      to: runEnd(
        { kind: "dash", steps: 0, from: { x, z } },
        aimDash({ x, z, heading }, command, foes),
        DASH.stopsAt,
      ),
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
    skySword: placeWay(FALLING_SWORD.reach, SKY_SWORD.farthest, FALLING_SWORD.coreRadius),
  },
  iceArcher: {
    dash: (caller, command, foes) => ({
      ...shotWay("volleyArrow", caller, aimShot(caller, command, foes)),
      // The arrows open like a fan, and this is its middle.
      halfWidth: ARROWS.volleyArrow.halfWidth + ICE_VOLLEY.spread * (ARROWS.volleyArrow.meters / 2),
    }),
    whirlwind: placeWay(ICE_RAIN.reach, RAIN_SHOT.farthest),
    skySword: (caller, command, foes) =>
      shotWay("winterArrow", caller, aimSkill(caller, command, foes)),
  },
  vampireMaid: {
    dash(caller, command, foes) {
      const { x, z } = caller;
      const { farthest } = BAT_POUNCE;
      const target = aimPlace(caller, command, foes, farthest);
      const land = runEnd(
        { kind: "batPounce", steps: 0, from: { x, z }, meters: pounceMeters(caller, target) },
        headingTowards(caller, target) ?? caller.heading,
        BAT_POUNCE.landsAt,
      );

      return {
        shape: "sky",
        from: land,
        to: land,
        halfWidth: BAT_POUNCE.reach,
        core: 0,
        farthest,
      };
    },
    whirlwind: (caller, command, foes) => ({
      shape: "run",
      ...throwWay(caller, aimSkill(caller, command, foes)),
      halfWidth: THROWN_AXE.halfWidth,
      core: 0,
      farthest: null,
    }),
    skySword: aroundWay(NIGHTFALL.reach),
  },
  eclipseMage: {
    dash: crystalWay,
    whirlwind: placeWay(LUNAR_FIELD.reach, SEAL_CALL.farthest),
    skySword(caller, command, foes) {
      const way = beamWay(caller, aimSkill(caller, command, foes));

      return {
        shape: "run",
        ...way,
        halfWidth: TOTAL_ECLIPSE.halfWidth,
        core: 0,
        farthest: null,
        caught: litBy(way, foes),
      };
    },
  },
  bonfireMage: {
    dash(caller, command, foes) {
      const way = laneWay(caller, aimSkill(caller, command, foes));
      const { halfWidth } = FLAME_LANE;

      return {
        shape: "run",
        ...way,
        halfWidth,
        core: 0,
        farthest: null,
        caught: foesOnWay(way, halfWidth, foes),
      };
    },
    whirlwind: placeWay(HEARTH.reach, HEARTH_CALL.farthest),
    skySword: placeWay(LAVA_METEOR.reach, METEOR_CALL.farthest, LAVA_METEOR.coreRadius),
  },
  engraver: {
    dash: rideWay,
    whirlwind: jaguarWay,
    skySword: placeWay(PEACOCK_PAGE.reach, PEACOCK_CALL.farthest),
  },
  leafSwordsman: { dash: dashReach, whirlwind: whirlwindReach, skySword: strongestReach },
  stormRunner: { dash: topReach, whirlwind: daggerReach, skySword: judgementReach },
};

/** What a skill would touch if it started now. It uses the aim of the real one, and changes nothing. */
export function reachOfSkill(
  caller: Caller,
  skill: AimedSkill,
  command: Command,
  foes: readonly Foe[],
): SkillReach {
  const { caught, ...way } = WAYS[caller.hero][skill](caller, followLock(command, foes), foes);
  const reached = caught ?? foes.filter((foe) => gapToWay(way.from, way.to, foe) <= way.halfWidth);

  return {
    skill,
    isReady: skill === "skySword" ? hasFullPower(caller) : caller.waits[skill] === 0,
    ...way,
    foes: reached.map(({ id }) => id),
  };
}
