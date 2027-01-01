import { type GroundPoint, headingTo, pointAhead } from "../../../geometry/shapes";
import { HEART_RADIUS, ROOTED_METERS } from "../../../map/lands/heart/heart-ground";
import { type AttackTraits, headingOf, land, pointsAround, runOver, STILL } from "../attack";
import { circle, lane, ring, slice } from "../shape";

/** From where he is rooted, anybody on the floor is closer than this. */
const EVERYWHERE = { nearest: 0, farthest: ROOTED_METERS + HEART_RADIUS + 1 } as const;

/** His arms are roots, so they reach the other side of the floor. */
const ARM_METERS = EVERYWHERE.farthest + 1;

/** Each thing that falls goes this much around the one before, so they never pile up. */
const SPIRAL_TURN = Math.PI * (3 - Math.sqrt(5));

const RUSH_SECONDS = 0.75;
const RUSH_BEYOND_METERS = 9;
const RAY_BEATS = [0, 1, 2];
const RAY_TURNS = [-0.84, -0.42, 0, 0.42, 0.84];
const HAIL = 20;

const STORM = 16;
const SWEEPS = 9;
const SWEEP_TURN = 0.24;
const ROOTS = 6;

const FLAMES = 8;
const FLAME_TURN = 0.26;
const EMBERS = 15;
const EMBER_STEP_METERS = 1.5;
const EMBER_SWAY_METERS = 3;
const LOOK_TURNS = [0, -0.36, 0.36, -0.72, 0.72];

/** The floor is always at the same side of him. */
function middleOfFloor(from: GroundPoint): GroundPoint {
  return pointAhead(from, 0, ROOTED_METERS);
}

function fallAround(middle: GroundPoint, heading: number, index: number, apart: number) {
  return pointAhead(middle, heading + index * SPIRAL_TURN, Math.sqrt(index) * apart);
}

/** Across the whole floor, along a way that bends like a snake and passes over somebody. */
function emberPlace(from: GroundPoint, target: GroundPoint, index: number): GroundPoint {
  const middle = (EMBERS - 1) / 2;
  const heading = headingTo(from, target) + Math.PI / 2;
  const along = pointAhead(target, heading, (index - middle) * EMBER_STEP_METERS);

  return pointAhead(along, heading - Math.PI / 2, Math.sin(index - middle) * EMBER_SWAY_METERS);
}

/** What he learned from the king of the farm. */
const FARM_ATTACKS = {
  /** A fist of wood on somebody, and then the ground around it opens. */
  wildFists: {
    ...EVERYWHERE,
    windupSeconds: 0.85,
    seconds: 1.4,
    repeats: 2,
    motion: STILL,
    zones: ({ target }) => [
      land(0.2, circle(target, 3.6)),
      land(1.2, ring(target, 3.4, 6.8), { warns: 0.9, share: 0.8 }),
    ],
  },
  /** A root runs under the floor and comes out along a whole way, twice. */
  wildRush: {
    ...EVERYWHERE,
    windupSeconds: 0.85,
    seconds: RUSH_SECONDS + 0.2,
    repeats: 2,
    motion: STILL,
    zones: ({ from, target }) =>
      runOver(
        { from, target: pointAhead(target, headingTo(from, target), RUSH_BEYOND_METERS) },
        { halfWidth: 1.9, startsAt: 0, seconds: RUSH_SECONDS },
      ),
  },
  /** Five rays of gold from his chest, which turn between one beat and the next. */
  wildRays: {
    ...EVERYWHERE,
    windupSeconds: 0.85,
    seconds: 2.2,
    repeats: 1,
    motion: STILL,
    ailment: "gilded",
    zones: (aim) =>
      RAY_BEATS.flatMap((beat) =>
        RAY_TURNS.map((turn) =>
          land(
            0.3 + beat * 0.85,
            lane(aim.from, headingOf(aim) + turn + beat * 0.21, {
              meters: ARM_METERS,
              halfWidth: 0.95,
            }),
            { warns: beat === 0 ? Infinity : 0.95, share: 0.85 },
          ),
        ),
      ),
  },
  /** Cashews fall in a wide spiral that starts on somebody. */
  wildHail: {
    ...EVERYWHERE,
    windupSeconds: 0.65,
    seconds: 3,
    repeats: 1,
    motion: STILL,
    ailment: "frozen",
    zones: (aim) =>
      Array.from({ length: HAIL }, (_, index) =>
        land(0.6 + index * 0.11, circle(fallAround(aim.target, headingOf(aim), index, 1.9), 1.55), {
          warns: 1,
          isThrown: true,
          share: 0.8,
        }),
      ),
  },
} as const satisfies Record<string, AttackTraits>;

/** What he learned from the king of the grove. */
const GROVE_ATTACKS = {
  /** Coconuts fall far from somebody first, and closer each time. */
  wildStorm: {
    ...EVERYWHERE,
    windupSeconds: 0.65,
    seconds: 2.7,
    repeats: 1,
    motion: STILL,
    ailment: "dazed",
    zones: (aim) =>
      Array.from({ length: STORM }, (_, index) =>
        land(
          0.6 + (STORM - 1 - index) * 0.12,
          circle(fallAround(aim.target, headingOf(aim), index, 2.1), 1.7),
          { warns: 1, isThrown: true, share: 0.8 },
        ),
      ),
  },
  /** One arm crosses the whole floor, and the only way out is to jump behind it. */
  wildSweep: {
    ...EVERYWHERE,
    windupSeconds: 0.85,
    seconds: 2.8,
    repeats: 1,
    motion: STILL,
    zones: (aim) => {
      const side = headingOf(aim) < 0 ? -1 : 1;

      return Array.from({ length: SWEEPS }, (_, index) =>
        land(
          0.3 + index * 0.28,
          slice(aim.from, side * (index - (SWEEPS - 1) / 2) * SWEEP_TURN, {
            radius: ARM_METERS,
            halfAngle: SWEEP_TURN / 2,
          }),
          { warns: 0.85, share: 0.85 },
        ),
      );
    },
  },
  /** Roots leave the ground around somebody in six ways, and then in the six between them. */
  wildStar: {
    ...EVERYWHERE,
    windupSeconds: 0.75,
    seconds: 1.6,
    repeats: 1,
    motion: STILL,
    ailment: "rooted",
    zones: (aim) =>
      Array.from({ length: ROOTS * 2 }, (_, index) => {
        const isSecond = index >= ROOTS;

        return land(
          isSecond ? 1.4 : 0.4,
          lane(
            aim.target,
            headingOf(aim) + ((index + Number(isSecond) / 2) / ROOTS) * Math.PI * 2,
            { meters: 12, halfWidth: 0.9 },
          ),
          { warns: isSecond ? 0.9 : Infinity, share: 0.85 },
        );
      }),
  },
  /** Green coconuts that stay on the floor, waiting for a foot. */
  wildMines: {
    ...EVERYWHERE,
    windupSeconds: 0.65,
    seconds: 1.1,
    repeats: 1,
    motion: STILL,
    zones: (aim) =>
      [
        ...pointsAround(aim.target, { count: 5, meters: 3, heading: headingOf(aim) }),
        ...pointsAround(aim.target, { count: 6, meters: 6.4, heading: headingOf(aim) + 0.5 }),
      ].map((place) =>
        land(0.9, circle(place, 0.75), { isThrown: true, leaves: "mine", share: 0.4 }),
      ),
  },
} as const satisfies Record<string, AttackTraits>;

/** What he learned from the serpent of fire. */
const FIRE_ATTACKS = {
  /** Flames over the whole floor, with a cold way between every two. Then the ways burn. */
  wildBreath: {
    ...EVERYWHERE,
    windupSeconds: 0.9,
    seconds: 1.7,
    repeats: 1,
    motion: STILL,
    zones: ({ from }) =>
      Array.from({ length: FLAMES }, (_, index) => {
        const isSecond = index % 2 === 1;

        return land(
          isSecond ? 1.5 : 0.4,
          slice(from, (index - (FLAMES - 1) / 2) * FLAME_TURN, {
            radius: ARM_METERS,
            halfAngle: FLAME_TURN / 2,
          }),
          { warns: isSecond ? 1 : Infinity, share: 0.9 },
        );
      }),
  },
  /** Rings that close on the altar, so the way out is through the one that has just burned. */
  wildCoils: {
    ...EVERYWHERE,
    windupSeconds: 0.9,
    seconds: 2.8,
    repeats: 1,
    motion: STILL,
    zones: ({ from }) => [
      land(0.4, ring(middleOfFloor(from), 9.4, HEART_RADIUS + 1), { share: 0.9 }),
      land(1.5, ring(middleOfFloor(from), 4.8, 9.6), { warns: 1, share: 0.9 }),
      land(2.6, circle(middleOfFloor(from), 5), { warns: 1 }),
    ],
  },
  /** Embers fall one after the other, from one side of somebody to the other. */
  wildEmbers: {
    ...EVERYWHERE,
    windupSeconds: 0.65,
    seconds: 2.4,
    repeats: 1,
    motion: STILL,
    zones: ({ from, target }) =>
      Array.from({ length: EMBERS }, (_, index) =>
        land(0.5 + index * 0.12, circle(emberPlace(from, target, index), 1.7), {
          warns: 1,
          isThrown: true,
          share: 0.8,
        }),
      ),
  },
  /** The light of his eyes, straight ahead and then to both sides. */
  wildEyes: {
    ...EVERYWHERE,
    windupSeconds: 0.9,
    seconds: 1.4,
    repeats: 1,
    motion: STILL,
    ailment: "dazed",
    zones: (aim) =>
      LOOK_TURNS.map((turn) =>
        land(
          turn === 0 ? 0.2 : 1.2,
          lane(aim.from, headingOf(aim) + turn, { meters: ARM_METERS, halfWidth: 1.5 }),
          { warns: turn === 0 ? Infinity : 0.95 },
        ),
      ),
  },
} as const satisfies Record<string, AttackTraits>;

/** The last enemy of all fights as the three kings that fell before him, bigger and from the wall. */
export const WILD_ATTACKS = { ...FARM_ATTACKS, ...GROVE_ATTACKS, ...FIRE_ATTACKS } as const;

type WildAttack = keyof typeof WILD_ATTACKS;

/** What he does in each part of the fight. */
export const WILD_PARTS = {
  1: ["wildFists", "wildRush", "wildRays", "wildHail"],
  2: ["wildStorm", "wildSweep", "wildStar", "wildMines"],
  3: ["wildBreath", "wildCoils", "wildEmbers", "wildEyes"],
} as const satisfies Record<1 | 2 | 3, readonly WildAttack[]>;
