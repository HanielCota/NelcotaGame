import { pointAhead } from "../../../geometry/shapes";
import { type AttackTraits, headingOf, land, pointsAround, runOver, STILL } from "../attack";
import { circle, lane, ring, slice } from "../shape";

const SCUTTLE_SECONDS = 0.42;
const BUBBLES = 9;

/** The two claws come one after the other, from the left and from the right. */
const CLAW_SIDES = [-0.62, 0.62];

/** A straight way through the target, this far to each side of straight ahead. */
const PINCER_TURNS = [-0.7, 0.7];
const PINCER_METERS = 9;

/** The crab of the shore closes the ways with its claws, and the sea answers when it calls. */
export const CRAB_ATTACKS = {
  /** One claw and then the other. Between the two, the side of the first one is safe. */
  clawSnap: {
    nearest: 0,
    farthest: 4.6,
    windupSeconds: 0.6,
    seconds: 1.15,
    repeats: 1,
    motion: STILL,
    ailment: "bleeding",
    zones: (aim) =>
      CLAW_SIDES.map((side, claw) =>
        land(
          0.15 + claw * 0.75,
          slice(aim.from, headingOf(aim) + side, { radius: 5.4, halfAngle: 0.8 }),
          { warns: claw === 0 ? Infinity : 0.75 },
        ),
      ),
  },
  /** Runs sideways over people, as crabs do, and aims again each time. */
  sideScuttle: {
    nearest: 1.5,
    farthest: 9,
    windupSeconds: 0.5,
    seconds: SCUTTLE_SECONDS + 0.12,
    repeats: 3,
    motion: { kind: "charge", seconds: SCUTTLE_SECONDS, beyond: 2.5, farthest: 10, backAt: null },
    zones: (aim) =>
      runOver(aim, { halfWidth: 1.2, startsAt: 0, seconds: SCUTTLE_SECONDS, share: 0.85 }),
  },
  /** Bubbles that burst one after the other, around somebody and then on them. */
  bubbleRain: {
    nearest: 2,
    farthest: 11,
    windupSeconds: 0.6,
    seconds: 1.75,
    repeats: 1,
    motion: STILL,
    zones: (aim) => [
      ...pointsAround(aim.target, { count: BUBBLES - 1, meters: 3.2, heading: headingOf(aim) }).map(
        (place, index) =>
          land(0.5 + index * 0.1, circle(place, 1.35), {
            isThrown: true,
            warns: 0.9,
            share: 0.75,
          }),
      ),
      land(1.6, circle(aim.target, 1.9), { isThrown: true, warns: 0.8 }),
    ],
  },
  /** Three waves that leave it and go away, each one farther. */
  tideRings: {
    nearest: 0,
    farthest: 7,
    windupSeconds: 0.7,
    seconds: 2,
    repeats: 1,
    motion: STILL,
    ailment: "frozen",
    zones: ({ from }) => [
      land(0.35, circle(from, 2.7), { share: 0.9 }),
      land(1.05, ring(from, 2.5, 5.2), { warns: 0.75, share: 0.9 }),
      land(1.75, ring(from, 5, 8), { warns: 0.75, share: 0.9 }),
    ],
  },
  /** Two cuts that cross where somebody is. */
  crossedClaws: {
    nearest: 2.5,
    farthest: 10,
    windupSeconds: 0.75,
    seconds: 0.4,
    repeats: 2,
    motion: STILL,
    zones: (aim) =>
      PINCER_TURNS.map((turn) => {
        const heading = headingOf(aim) + turn;
        const start = pointAhead(aim.target, heading + Math.PI, PINCER_METERS / 2);

        return land(0.2, lane(start, heading, { meters: PINCER_METERS, halfWidth: 0.85 }));
      }),
  },
} as const satisfies Record<string, AttackTraits>;
