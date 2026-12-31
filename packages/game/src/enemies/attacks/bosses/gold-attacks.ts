import { type GroundPoint, pointAhead } from "../../../geometry/shapes";
import { type Aim, type AttackTraits, headingOf, land, runOver, STILL } from "../attack";
import { circle, lane, ring } from "../shape";

const DASH_SECONDS = 0.38;

const FAN_TURNS = [-0.96, -0.48, 0, 0.48, 0.96];
const FAN_LANE = { meters: 10.5, halfWidth: 0.6 };

const CROSS_LANE = { meters: 8.5, halfWidth: 0.85 };
const QUARTERS = [0, 1, 2, 3];

const SQUARES = 4;
const SQUARE_METERS = 2.6;

/** The middle of each square of a board around the target, and which half of them it belongs to. */
function boardAround(aim: Aim): { place: GroundPoint; isOdd: boolean }[] {
  const heading = headingOf(aim);
  const middle = (SQUARES - 1) / 2;

  return Array.from({ length: SQUARES ** 2 }, (_, index) => {
    const row = Math.floor(index / SQUARES);
    const column = index % SQUARES;
    const ahead = pointAhead(aim.target, heading, (row - middle) * SQUARE_METERS);

    return {
      place: pointAhead(ahead, heading + Math.PI / 2, (column - middle) * SQUARE_METERS),
      isOdd: (row + column) % 2 === 1,
    };
  });
}

/** The golden one fights in straight lines, and is never where somebody left it. */
export const GOLD_ATTACKS = {
  /** Falls from very high, and the ground answers around it. */
  meteor: {
    nearest: 2.5,
    farthest: 10,
    windupSeconds: 0.7,
    seconds: 1.35,
    repeats: 1,
    motion: { kind: "leap", meters: 4.2, seconds: 0.65 },
    ailment: "gilded",
    zones: ({ target }) => [
      land(0.65, circle(target, 2.4)),
      land(1.2, ring(target, 2.2, 5), { warns: 0.7, share: 0.8 }),
    ],
  },
  /** Three dashes, each one aimed again. */
  tripleDash: {
    nearest: 1.5,
    farthest: 9,
    windupSeconds: 0.5,
    seconds: DASH_SECONDS + 0.12,
    repeats: 3,
    motion: { kind: "charge", seconds: DASH_SECONDS, beyond: 2.5, farthest: 10, backAt: null },
    ailment: "bleeding", // from the spurs
    zones: (aim) => runOver(aim, { halfWidth: 1, startsAt: 0, seconds: DASH_SECONDS, share: 0.8 }),
  },
  /** Five rows of coins, and then the ways between them. */
  coinFan: {
    nearest: 1.5,
    farthest: 9.5,
    windupSeconds: 0.7,
    seconds: 1.35,
    repeats: 1,
    motion: STILL,
    zones: (aim) => [
      ...FAN_TURNS.map((turn) => land(0.2, lane(aim.from, headingOf(aim) + turn, FAN_LANE))),
      ...FAN_TURNS.slice(1).map((turn) =>
        land(1.1, lane(aim.from, headingOf(aim) + turn - 0.24, FAN_LANE), { warns: 0.75 }),
      ),
    ],
  },
  /** A cross with it in the middle, and then the same cross with an eighth of a turn. */
  goldenCross: {
    nearest: 0,
    farthest: 5.5,
    windupSeconds: 0.6,
    seconds: 1.25,
    repeats: 1,
    motion: STILL,
    zones: (aim) =>
      [0, 1].flatMap((beat) =>
        QUARTERS.map((quarter) =>
          land(
            0.2 + beat * 0.8,
            lane(aim.from, headingOf(aim) + ((quarter + beat / 2) * Math.PI) / 2, CROSS_LANE),
            { warns: beat === 0 ? Infinity : 0.7 },
          ),
        ),
      ),
  },
  /** Coins fall on half of a board, and then on the other half. */
  coinBoard: {
    nearest: 0,
    farthest: 9,
    windupSeconds: 0.7,
    seconds: 1.6,
    repeats: 1,
    motion: STILL,
    zones: (aim) =>
      boardAround(aim).map(({ place, isOdd }) =>
        land(isOdd ? 1.35 : 0.5, circle(place, 1.28), {
          warns: isOdd ? 0.75 : Infinity,
          isThrown: true,
          share: 0.9,
        }),
      ),
  },
} as const satisfies Record<string, AttackTraits>;
