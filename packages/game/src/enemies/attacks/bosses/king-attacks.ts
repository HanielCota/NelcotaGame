import { pointAhead } from "../../../geometry/shapes";
import { type AttackTraits, headingOf, land, pointsAround, runOver, STILL } from "../attack";
import { circle, lane, ring, slice } from "../shape";

const QUAKE_LANDINGS = [0.45, 1.3, 2.15];
const RUSH_SECONDS = 0.7;

const CROWN_BEATS = [0, 1, 2, 3, 4];
const QUARTERS = [0, 1, 2, 3];

const HAIL = 13;
/** Each fruit of the hail falls this much around the one before, so they never pile up. */
const HAIL_TURN = Math.PI * (3 - Math.sqrt(5));

/** The king knows something of each one that he sent before. */
export const KING_ATTACKS = {
  /** The middle, the outside and the middle again. */
  royalQuake: {
    nearest: 0,
    farthest: 6,
    windupSeconds: 0.75,
    seconds: 2.45,
    repeats: 1,
    motion: { kind: "jumps", meters: 1.6, landings: QUAKE_LANDINGS },
    zones: ({ from }) => [
      land(0.45, circle(from, 3.6), { share: 0.9 }),
      land(1.3, ring(from, 3.2, 7.6), { warns: 0.85, share: 0.9 }),
      land(2.15, circle(from, 5), { warns: 0.85 }),
    ],
  },
  /** Two leaps, and the ground around each one opens after it. */
  royalLeap: {
    nearest: 3,
    farthest: 11,
    windupSeconds: 0.7,
    seconds: 1.2,
    repeats: 2,
    motion: { kind: "leap", meters: 3.6, seconds: 0.6 },
    zones: ({ target }) => [
      land(0.6, circle(target, 3)),
      land(1.1, ring(target, 2.8, 5.4), { warns: 0.65, share: 0.8 }),
    ],
  },
  /** Runs over everybody, turns around and does it again. */
  royalRush: {
    nearest: 3,
    farthest: 12,
    windupSeconds: 0.7,
    seconds: RUSH_SECONDS + 0.15,
    repeats: 2,
    motion: { kind: "charge", seconds: RUSH_SECONDS, beyond: 3.5, farthest: 14, backAt: null },
    zones: (aim) => runOver(aim, { halfWidth: 1.75, startsAt: 0, seconds: RUSH_SECONDS }),
  },
  /** Four rays that turn around him. */
  crownRays: {
    nearest: 0,
    farthest: 8,
    windupSeconds: 0.75,
    seconds: 2.2,
    repeats: 1,
    motion: STILL,
    ailment: "gilded",
    zones: (aim) =>
      CROWN_BEATS.flatMap((beat) =>
        QUARTERS.map((quarter) =>
          land(
            0.2 + beat * 0.42,
            lane(aim.from, headingOf(aim) + (quarter * Math.PI) / 2 + beat * 0.32, {
              meters: 10,
              halfWidth: 0.8,
            }),
            { warns: beat === 0 ? Infinity : 0.65, share: 0.8 },
          ),
        ),
      ),
  },
  /** Two circles of mines, one around somebody and one farther. */
  royalMines: {
    nearest: 3,
    farthest: 12,
    windupSeconds: 0.6,
    seconds: 1,
    repeats: 1,
    motion: STILL,
    zones: (aim) =>
      [
        ...pointsAround(aim.target, { count: 4, meters: 2.6, heading: headingOf(aim) }),
        ...pointsAround(aim.target, { count: 5, meters: 5.6, heading: headingOf(aim) + 0.4 }),
      ].map((place) =>
        land(0.8, circle(place, 0.75), { isThrown: true, leaves: "mine", share: 0.4 }),
      ),
  },
  /** A blow so wide in front that only his back is safe, and then his back too. */
  royalFists: {
    nearest: 0,
    farthest: 4.8,
    windupSeconds: 0.65,
    seconds: 1.2,
    repeats: 1,
    motion: STILL,
    ailment: "dazed",
    zones: (aim) => [
      land(0.15, slice(aim.from, headingOf(aim), { radius: 6.6, halfAngle: 1.5 })),
      land(0.95, slice(aim.from, headingOf(aim) + Math.PI, { radius: 5.6, halfAngle: 1.6 }), {
        warns: 0.7,
      }),
    ],
  },
  /** Cashews fall in a spiral that starts on somebody. */
  cashewHail: {
    nearest: 2,
    farthest: 12,
    windupSeconds: 0.6,
    seconds: 2.2,
    repeats: 1,
    motion: STILL,
    ailment: "frozen",
    zones: (aim) =>
      Array.from({ length: HAIL }, (_, index) =>
        land(
          0.6 + index * 0.12,
          circle(
            pointAhead(aim.target, headingOf(aim) + index * HAIL_TURN, Math.sqrt(index) * 1.75),
            1.45,
          ),
          { warns: 0.95, isThrown: true, share: 0.8 },
        ),
      ),
  },
} as const satisfies Record<string, AttackTraits>;
