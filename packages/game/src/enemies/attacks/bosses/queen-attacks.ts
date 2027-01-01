import { type AttackTraits, headingOf, land, pointsAround, STILL } from "../attack";
import { circle, lane, ring, slice } from "../shape";

const THORN_SLICES = 7;
const THORN_STEP = 0.36;

const MINES = 6;

/** The queen fights from far: she aims, closes the ways and leaves traps behind. */
export const QUEEN_ATTACKS = {
  /** A straight shot that crosses the whole field, twice. */
  royalShot: {
    nearest: 3,
    farthest: 14,
    windupSeconds: 0.75,
    seconds: 0.4,
    repeats: 2,
    motion: STILL,
    zones: (aim) => [
      land(0.15, lane(aim.from, headingOf(aim), { meters: 17, halfWidth: 0.95 }), { share: 1.2 }),
    ],
  },
  /** Nuts that stay on the ground, waiting for a foot. */
  landMines: {
    nearest: 2,
    farthest: 12,
    windupSeconds: 0.6,
    seconds: 1,
    repeats: 1,
    motion: STILL,
    zones: (aim) =>
      pointsAround(aim.target, { count: MINES, meters: 3.1, heading: headingOf(aim) }).map(
        (place) => land(0.8, circle(place, 0.75), { isThrown: true, leaves: "mine", share: 0.5 }),
      ),
  },
  /** Thorns grow around somebody, and then right under them. */
  thornCage: {
    nearest: 2,
    farthest: 12,
    windupSeconds: 0.65,
    seconds: 1.4,
    repeats: 1,
    motion: STILL,
    ailment: "rooted",
    zones: ({ target }) => [
      land(0.3, ring(target, 1.9, 4.6)),
      land(1.2, circle(target, 2.1), { warns: 0.75 }),
    ],
  },
  /** Slices that close like a fan, from one side to the other. */
  thornFan: {
    nearest: 0,
    farthest: 9,
    windupSeconds: 0.7,
    seconds: 1.6,
    repeats: 1,
    motion: STILL,
    ailment: "bleeding",
    zones: (aim) =>
      Array.from({ length: THORN_SLICES }, (_, index) =>
        land(
          0.2 + index * 0.18,
          slice(aim.from, headingOf(aim) + (index - (THORN_SLICES - 1) / 2) * THORN_STEP, {
            radius: 10,
            halfAngle: THORN_STEP / 2,
          }),
          { warns: 0.85, share: 0.9 },
        ),
      ),
  },
  /** Nuts on somebody and around them, and then in the holes between. */
  nutRain: {
    nearest: 3,
    farthest: 12,
    windupSeconds: 0.65,
    seconds: 1.75,
    repeats: 1,
    motion: STILL,
    zones: (aim) => [
      land(0.75, circle(aim.target, 1.35), { isThrown: true }),
      ...pointsAround(aim.target, { count: 5, meters: 3.6, heading: headingOf(aim) }).map((place) =>
        land(0.75, circle(place, 1.35), { isThrown: true }),
      ),
      ...pointsAround(aim.target, {
        count: 5,
        meters: 2.4,
        heading: headingOf(aim) + Math.PI / 5,
      }).map((place) => land(1.6, circle(place, 1.2), { isThrown: true, warns: 0.75 })),
    ],
  },
  /** Who comes too close is sent away. */
  petalBurst: {
    nearest: 0,
    farthest: 3.2,
    windupSeconds: 0.5,
    seconds: 0.4,
    repeats: 1,
    motion: STILL,
    zones: ({ from }) => [land(0.15, circle(from, 3.6), { share: 0.9 })],
  },
} as const satisfies Record<string, AttackTraits>;
