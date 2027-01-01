import { pointAhead } from "../../../geometry/shapes";
import { type AttackTraits, headingOf, land, pointsAround, runOver, STILL } from "../attack";
import { circle, lane, ring, slice } from "../shape";

const QUAKE_LANDINGS = [0.5, 1.35, 2.2];
const ROLL_SECONDS = 0.7;
const STORM = 14;

/** Each coconut of the storm falls this much around the one before, so they never pile up. */
const STORM_TURN = Math.PI * (3 - Math.sqrt(5));
const SWEEPS = 8;
const SWEEP_TURN = 0.72;
const ROOTS = 6;

/** The king of the grove is heavy: he rolls, shakes the sand and calls the palms to help him. */
export const COCONUT_ATTACKS = {
  /** Rolls over everybody, turns around and rolls again. */
  coconutRoll: {
    nearest: 3,
    farthest: 12,
    windupSeconds: 0.75,
    seconds: ROLL_SECONDS + 0.15,
    repeats: 2,
    motion: { kind: "charge", seconds: ROLL_SECONDS, beyond: 3.5, farthest: 14, backAt: null },
    zones: (aim) => runOver(aim, { halfWidth: 1.75, startsAt: 0, seconds: ROLL_SECONDS }),
  },
  /** Coconuts fall far from somebody first, and closer each time. */
  coconutStorm: {
    nearest: 2,
    farthest: 12,
    windupSeconds: 0.6,
    seconds: 2.4,
    repeats: 1,
    motion: STILL,
    ailment: "dazed",
    zones: (aim) =>
      Array.from({ length: STORM }, (_, index) =>
        land(
          0.6 + (STORM - 1 - index) * 0.12,
          circle(
            pointAhead(aim.target, headingOf(aim) + index * STORM_TURN, Math.sqrt(index) * 1.8),
            1.45,
          ),
          { warns: 0.95, isThrown: true, share: 0.8 },
        ),
      ),
  },
  /** A leaf as long as a palm turns around him, and people turn with it. */
  palmSweep: {
    nearest: 0,
    farthest: 7,
    windupSeconds: 0.75,
    seconds: 2,
    repeats: 1,
    motion: STILL,
    zones: (aim) =>
      Array.from({ length: SWEEPS }, (_, index) =>
        land(
          0.2 + index * 0.22,
          slice(aim.from, headingOf(aim) - 1 + index * SWEEP_TURN, { radius: 8, halfAngle: 0.4 }),
          { warns: 0.75, share: 0.85 },
        ),
      ),
  },
  /** The outside first, then the middle, and then farther than anybody expects. */
  sandQuake: {
    nearest: 0,
    farthest: 6,
    windupSeconds: 0.75,
    seconds: 2.5,
    repeats: 1,
    motion: { kind: "jumps", meters: 1.7, landings: QUAKE_LANDINGS },
    zones: ({ from }) => [
      land(0.5, ring(from, 3.2, 6.6), { share: 0.9 }),
      land(1.35, circle(from, 3.9), { warns: 0.85 }),
      land(2.2, ring(from, 3.4, 8.6), { warns: 0.85, share: 0.9 }),
    ],
  },
  /** Roots run away from him in six ways, and then in the six between them. */
  rootStar: {
    nearest: 0,
    farthest: 9,
    windupSeconds: 0.7,
    seconds: 1.45,
    repeats: 1,
    motion: STILL,
    ailment: "rooted",
    zones: (aim) =>
      Array.from({ length: ROOTS * 2 }, (_, index) => {
        const isSecond = index >= ROOTS;

        return land(
          isSecond ? 1.25 : 0.35,
          lane(aim.from, headingOf(aim) + ((index + Number(isSecond) / 2) / ROOTS) * Math.PI * 2, {
            meters: 10,
            halfWidth: 0.8,
          }),
          { warns: isSecond ? 0.8 : Infinity, share: 0.85 },
        );
      }),
  },
  /** Green coconuts that stay on the sand, waiting for a foot. */
  coconutMines: {
    nearest: 3,
    farthest: 12,
    windupSeconds: 0.6,
    seconds: 1,
    repeats: 1,
    motion: STILL,
    zones: (aim) =>
      [
        ...pointsAround(aim.target, { count: 5, meters: 2.8, heading: headingOf(aim) }),
        ...pointsAround(aim.target, { count: 5, meters: 5.8, heading: headingOf(aim) + 0.5 }),
      ].map((place) =>
        land(0.8, circle(place, 0.75), { isThrown: true, leaves: "mine", share: 0.4 }),
      ),
  },
  /** Three jumps after somebody, each one with its own mark. */
  coconutCrush: {
    nearest: 2.5,
    farthest: 11,
    windupSeconds: 0.55,
    seconds: 0.6,
    repeats: 3,
    motion: { kind: "leap", meters: 3.4, seconds: 0.6 },
    zones: ({ target }) => [land(0.6, circle(target, 2.7), { share: 0.9 })],
  },
} as const satisfies Record<string, AttackTraits>;
