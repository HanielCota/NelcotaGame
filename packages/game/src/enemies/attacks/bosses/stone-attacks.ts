import { type GroundPoint, pointAhead } from "../../../geometry/shapes";
import { fitsBody } from "../../../movement/body";
import { ROCK } from "../../ground/rocks";
import { type AttackTraits, headingOf, land, pointsAround, runOver, STILL } from "../attack";
import { circle, ring, slice } from "../shape";

const QUAKE_LANDINGS = [0.4, 1.25, 2.1];
const QUAKE_METERS = [2.8, 4.9, 7.2];

const ROLL_SECONDS = 0.75;

const CRACK_TURNS = [-0.55, 0, 0.55];
const CRACK_STARTS_METERS = 1.4;
const CRACK_ENDS_METERS = 10.1;
const CRACK_SECONDS = 0.75;

const FALLEN_ROCKS = 3;
const ROCK_LANDING_RADIUS = 1.6;

/** To the side of who it aims at, so a rock does not always stop its next roll. */
const RAIN_TURN = Math.PI / 3;
const RAIN_METERS = 6;

const CALL_SECONDS = 0.8;
const CALL_METERS = 7;

/** As far as the circle of its fight. */
const WAVE_METERS = 22;

/** Turns to try until its three rocks fit between the trees, as a share of the way to the next one. */
const SHELTER_TURNS = [0, 0.125, 0.25, 0.375, 0.5, 0.625, 0.75, 0.875];

/** Without a rock nobody would be safe from the wave, so all of them need free ground. */
function findShelters(middle: GroundPoint): GroundPoint[] {
  const ways = SHELTER_TURNS.map((turn) =>
    pointsAround(middle, {
      count: FALLEN_ROCKS,
      meters: CALL_METERS,
      heading: (turn * Math.PI * 2) / FALLEN_ROCKS,
    }),
  );

  return (
    ways.find((places) => places.every((place) => fitsBody(place, ROCK.radius))) ?? ways[0] ?? []
  );
}

/** The stone one is slow, and breaks the ground around it. */
export const STONE_ATTACKS = {
  /** Jumps three times in the same place, and each landing shakes more ground. */
  quake: {
    nearest: 0,
    farthest: 5.5,
    windupSeconds: 0.75,
    seconds: 2.4,
    repeats: 1,
    motion: { kind: "jumps", meters: 1.5, landings: QUAKE_LANDINGS },
    zones: ({ from }) =>
      QUAKE_LANDINGS.map((landsAt, jump) =>
        land(landsAt, circle(from, QUAKE_METERS[jump] ?? 0), {
          warns: jump === 0 ? Infinity : 0.85,
          share: 0.8 + jump * 0.1,
        }),
      ),
  },
  /** Rolls over everybody in a straight way, and also over a rock, which costs it more. */
  boulder: {
    nearest: 3.5,
    farthest: 11,
    windupSeconds: 0.85,
    seconds: ROLL_SECONDS + 0.2,
    repeats: 1,
    crashSeconds: 2,
    motion: { kind: "charge", seconds: ROLL_SECONDS, beyond: 3, farthest: 12, backAt: null },
    zones: (aim) => runOver(aim, { halfWidth: 1.35, startsAt: 0, seconds: ROLL_SECONDS }),
  },
  /** Both fists in front, and then a turn that reaches whoever ran behind it. */
  doubleFist: {
    nearest: 0,
    farthest: 4,
    windupSeconds: 0.65,
    seconds: 1.2,
    repeats: 1,
    motion: STILL,
    ailment: "dazed",
    zones: (aim) => [
      land(0.15, slice(aim.from, headingOf(aim), { radius: 5.2, halfAngle: 1.05 })),
      land(0.95, slice(aim.from, headingOf(aim) + Math.PI, { radius: 4.6, halfAngle: 1.7 }), {
        warns: 0.7,
        share: 0.9,
      }),
    ],
  },
  /** Three cracks open from its feet, and run away from it. */
  cracks: {
    nearest: 2,
    farthest: 9.5,
    windupSeconds: 0.75,
    seconds: 1,
    repeats: 1,
    motion: STILL,
    zones: (aim) =>
      CRACK_TURNS.flatMap((turn) => {
        const heading = headingOf(aim) + turn;

        return runOver(
          {
            from: pointAhead(aim.from, heading, CRACK_STARTS_METERS),
            target: pointAhead(aim.from, heading, CRACK_ENDS_METERS),
          },
          { halfWidth: 1.1, startsAt: 0, seconds: CRACK_SECONDS },
        );
      }),
  },
  /** Stones fall far around it, and three of them stay. The safe place is beside it. */
  rockfall: {
    nearest: 2.5,
    farthest: 8.5,
    windupSeconds: 1,
    seconds: 0.55,
    repeats: 1,
    motion: STILL,
    zones: (aim) => [
      land(0.35, ring(aim.from, 3.1, 9)),
      ...pointsAround(aim.from, {
        count: FALLEN_ROCKS,
        meters: RAIN_METERS,
        heading: headingOf(aim) + RAIN_TURN,
      }).map((place) => land(0.35, circle(place, ROCK_LANDING_RADIUS), { leaves: "rock" })),
    ],
  },
  /** Its great moment begins: it leaps to the middle of its place, and three rocks fall around it. */
  rockCall: {
    nearest: 0,
    farthest: Infinity,
    windupSeconds: 0.9,
    seconds: CALL_SECONDS + 0.5,
    repeats: 1,
    motion: { kind: "leap", meters: 3.2, seconds: CALL_SECONDS },
    zones: ({ target }) => [
      land(CALL_SECONDS, circle(target, 3), { share: 0.8 }),
      ...findShelters(target).map((place) =>
        land(CALL_SECONDS, circle(place, ROCK_LANDING_RADIUS), { share: 0.8, leaves: "rock" }),
      ),
    ],
  },
  /** And then a wave over the whole circle of the fight. Only behind a rock there is no danger. */
  shockwave: {
    nearest: 0,
    farthest: Infinity,
    windupSeconds: 4.7,
    seconds: 0.6,
    repeats: 1,
    motion: STILL,
    stopsAtRocks: true,
    healthShare: { first: 0.8, later: 0.9 },
    zones: ({ from }) => [land(0.3, circle(from, WAVE_METERS))],
  },
} as const satisfies Record<string, AttackTraits>;
