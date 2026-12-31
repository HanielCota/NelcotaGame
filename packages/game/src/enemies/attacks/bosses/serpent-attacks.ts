import { type GroundPoint, metersBetween, pointAhead } from "../../../geometry/shapes";
import {
  type Aim,
  type AttackTraits,
  headingOf,
  land,
  pointsAround,
  runOver,
  STILL,
} from "../attack";
import { circle, lane, ring, slice } from "../shape";

const RUSH_SECONDS = 0.5;
const BREATHS = 6;
const BREATH_TURN = 0.42;
const EMBERS = 14;
const EMBER_STEP_METERS = 1.25;
const EMBER_SWAY_METERS = 2.6;
const LOOK_TURNS = [0, -0.42, 0.42, -0.84, 0.84];
const RAYS = 5;
const SPARKS = 6;

/** Where each ember falls: along a way that bends like the body of a snake, and past somebody. */
function emberPlace(aim: Aim, index: number): GroundPoint {
  const heading = headingOf(aim);
  const starts = Math.max(metersBetween(aim.from, aim.target) - 7, 1.5);
  const ahead = pointAhead(aim.from, heading, starts + index * EMBER_STEP_METERS);

  return pointAhead(ahead, heading + Math.PI / 2, Math.sin(index * 0.9) * EMBER_SWAY_METERS);
}

/** The serpent of fire is the fastest of all, and nobody should look it in the eyes. */
export const SERPENT_ATTACKS = {
  /** Fire that goes from one side to the other, in front of it. */
  fireBreath: {
    nearest: 0,
    farthest: 8.5,
    windupSeconds: 0.75,
    seconds: 1.75,
    repeats: 1,
    motion: STILL,
    zones: (aim) =>
      Array.from({ length: BREATHS }, (_, index) =>
        land(
          0.25 + index * 0.24,
          slice(aim.from, headingOf(aim) + (index - (BREATHS - 1) / 2) * BREATH_TURN, {
            radius: 9.5,
            halfAngle: 0.26,
          }),
          { warns: 0.8, share: 0.9 },
        ),
      ),
  },
  /** Crosses the yard three times, as fast as a flame. */
  serpentRush: {
    nearest: 2.5,
    farthest: 12,
    windupSeconds: 0.6,
    seconds: RUSH_SECONDS + 0.12,
    repeats: 3,
    motion: { kind: "charge", seconds: RUSH_SECONDS, beyond: 3, farthest: 13, backAt: null },
    zones: (aim) =>
      runOver(aim, { halfWidth: 1.5, startsAt: 0, seconds: RUSH_SECONDS, share: 0.9 }),
  },
  /** Its rings close from the outside, so the way out is through the one that has just burned. */
  closingCoils: {
    nearest: 0,
    farthest: 7,
    windupSeconds: 0.75,
    seconds: 2.4,
    repeats: 1,
    motion: STILL,
    zones: ({ from }) => [
      land(0.3, ring(from, 5.6, 9), { share: 0.9 }),
      land(1.2, ring(from, 2.8, 5.8), { warns: 0.85, share: 0.9 }),
      land(2.1, circle(from, 3.2), { warns: 0.85 }),
    ],
  },
  /** Embers fall one after the other, along the way that a snake would take. */
  emberTrail: {
    nearest: 2,
    farthest: 12,
    windupSeconds: 0.6,
    seconds: 2.1,
    repeats: 1,
    motion: STILL,
    zones: (aim) =>
      Array.from({ length: EMBERS }, (_, index) =>
        land(0.5 + index * 0.11, circle(emberPlace(aim, index), 1.5), {
          warns: 0.95,
          isThrown: true,
          share: 0.8,
        }),
      ),
  },
  /** The light of its eyes, straight ahead and then to both sides. */
  blindingEyes: {
    nearest: 2.5,
    farthest: 13,
    windupSeconds: 0.8,
    seconds: 1.15,
    repeats: 1,
    motion: STILL,
    ailment: "dazed",
    zones: (aim) =>
      LOOK_TURNS.map((turn) =>
        land(
          turn === 0 ? 0.2 : 1,
          lane(aim.from, headingOf(aim) + turn, { meters: 16, halfWidth: 1.15 }),
          { warns: turn === 0 ? Infinity : 0.8 },
        ),
      ),
  },
  /** The ground opens under it in five ways, and then in the five between them. */
  fireStar: {
    nearest: 0,
    farthest: 8,
    windupSeconds: 0.75,
    seconds: 1.5,
    repeats: 1,
    motion: STILL,
    zones: (aim) =>
      Array.from({ length: RAYS * 2 }, (_, index) => {
        const isSecond = index >= RAYS;

        return land(
          isSecond ? 1.3 : 0.35,
          lane(aim.from, headingOf(aim) + ((index + Number(isSecond) / 2) / RAYS) * Math.PI * 2, {
            meters: 11,
            halfWidth: 1,
          }),
          { warns: isSecond ? 0.85 : Infinity, share: 0.9 },
        );
      }),
  },
  /** Dives on somebody, and the fire comes out around the hole. */
  fireDive: {
    nearest: 3,
    farthest: 12,
    windupSeconds: 0.7,
    seconds: 1.35,
    repeats: 1,
    motion: { kind: "leap", meters: 3.8, seconds: 0.6 },
    zones: (aim) => [
      land(0.6, circle(aim.target, 3)),
      ...pointsAround(aim.target, { count: SPARKS, meters: 4.8, heading: headingOf(aim) }).map(
        (place) => land(1.25, circle(place, 1.5), { warns: 0.75, isThrown: true, share: 0.8 }),
      ),
    ],
  },
} as const satisfies Record<string, AttackTraits>;
