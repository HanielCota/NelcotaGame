import { pointAhead } from "../../../geometry/shapes";
import { type AttackTraits, headingOf, land, runOver, STILL } from "../attack";
import { circle, ring, slice } from "../shape";

const SLIDE_SECONDS = 0.6;
const SLIDE_BACK_AT = 1;
const SLIDE_BACK_WARNS_AT = 0.4;

const SPIT_TURNS = [-0.55, 0.55, 0];
const GEYSERS = 14;

/** The muddy one is quick, and spreads mud everywhere. */
export const MUD_ATTACKS = {
  /** Three short leaps after somebody. */
  bellyHops: {
    nearest: 0,
    farthest: 5.5,
    windupSeconds: 0.5,
    seconds: 0.42,
    repeats: 3,
    motion: { kind: "leap", meters: 1.8, seconds: 0.42 },
    zones: ({ target }) => [land(0.42, circle(target, 1.8), { share: 0.9 })],
  },
  /** Slides on its belly past somebody, and comes back by the same way. */
  mudSlide: {
    nearest: 2,
    farthest: 9,
    windupSeconds: 0.7,
    seconds: SLIDE_BACK_AT + SLIDE_SECONDS + 0.15,
    repeats: 1,
    motion: {
      kind: "charge",
      seconds: SLIDE_SECONDS,
      beyond: 3,
      farthest: 11,
      backAt: SLIDE_BACK_AT,
    },
    zones: (aim) => [
      ...runOver(aim, { halfWidth: 1.2, startsAt: 0, seconds: SLIDE_SECONDS }),
      ...runOver(
        { from: aim.target, target: aim.from },
        { halfWidth: 1.2, startsAt: SLIDE_BACK_AT, seconds: SLIDE_SECONDS },
      ).map((zone) => ({ ...zone, warns: zone.landsAt - SLIDE_BACK_WARNS_AT })),
    ],
  },
  /** Spits to one side, to the other and then to the middle. */
  mudSpit: {
    nearest: 0,
    farthest: 7,
    windupSeconds: 0.6,
    seconds: 1.4,
    repeats: 1,
    motion: STILL,
    ailment: "poisoned",
    zones: (aim) =>
      SPIT_TURNS.map((turn, spit) =>
        land(
          0.15 + spit * 0.5,
          slice(aim.from, headingOf(aim) + turn, { radius: 7.5, halfAngle: 0.34 }),
          { warns: spit === 0 ? Infinity : 0.75, share: 0.9 },
        ),
      ),
  },
  /** Mud jumps out of the ground in a spiral that opens around it. */
  geysers: {
    nearest: 0,
    farthest: 8,
    windupSeconds: 0.65,
    seconds: 1.9,
    repeats: 1,
    motion: STILL,
    zones: (aim) =>
      Array.from({ length: GEYSERS }, (_, index) =>
        land(
          0.15 + index * 0.12,
          circle(pointAhead(aim.from, headingOf(aim) + index * 0.95, 1.5 + index * 0.45), 1.15),
          { warns: 0.85, share: 0.8 },
        ),
      ),
  },
  /** Spins close to the body, and then throws all that mud to the outside. */
  mudSpin: {
    nearest: 0,
    farthest: 4,
    windupSeconds: 0.6,
    seconds: 1.2,
    repeats: 1,
    motion: STILL,
    zones: ({ from }) => [
      land(0.2, circle(from, 3)),
      land(1, ring(from, 2.8, 6.6), { warns: 0.75, share: 0.9 }),
    ],
  },
} as const satisfies Record<string, AttackTraits>;
