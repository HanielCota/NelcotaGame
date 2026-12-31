import { pointAhead } from "../../geometry/shapes";
import { type AttackTraits, headingOf, land, runOver, STILL } from "./attack";
import { circle } from "./shape";

const ROLL_SECONDS = 0.6;
const BASH_SECONDS = 0.28;

/** Where the thorns fall around the target, across the way that they fly. */
const THORN_SIDES = [0, -1.9, 1.9];

/** What the fruits of the trees do. */
export const FRUIT_ATTACKS = {
  pounce: {
    nearest: 0,
    farthest: 4.2,
    windupSeconds: 0.55,
    seconds: 0.45,
    repeats: 1,
    motion: { kind: "leap", meters: 1.9, seconds: 0.45 },
    zones: ({ target }) => [land(0.45, circle(target, 1.25))],
  },
  toss: {
    nearest: 0,
    farthest: 8.5,
    windupSeconds: 0.6,
    seconds: 0.65,
    repeats: 1,
    motion: STILL,
    zones: ({ target }) => [land(0.65, circle(target, 1.1), { isThrown: true })],
  },
  explosion: {
    nearest: 0,
    farthest: 1.7,
    windupSeconds: 0.6,
    seconds: 0.1,
    repeats: 1,
    motion: STILL,
    zones: ({ from }) => [land(0.1, circle(from, 2.3))],
  },
  /** A short run with the shield in front. */
  shieldBash: {
    nearest: 0,
    farthest: 3.2,
    windupSeconds: 0.6,
    seconds: BASH_SECONDS,
    repeats: 1,
    motion: { kind: "charge", seconds: BASH_SECONDS, beyond: 0.8, farthest: 4, backAt: null },
    zones: (aim) => runOver(aim, { halfWidth: 0.85, startsAt: 0, seconds: BASH_SECONDS }),
  },
  /** Closes into a ball and crosses the field, past who it wants to hit. */
  roll: {
    nearest: 0,
    farthest: 7.5,
    windupSeconds: 0.75,
    seconds: ROLL_SECONDS,
    repeats: 1,
    motion: { kind: "charge", seconds: ROLL_SECONDS, beyond: 2.5, farthest: 9.5, backAt: null },
    zones: (aim) => runOver(aim, { halfWidth: 0.75, startsAt: 0, seconds: ROLL_SECONDS }),
  },
  /** One in the middle, and then one to each side, where people run to. */
  thornSpit: {
    nearest: 0,
    farthest: 9,
    windupSeconds: 0.7,
    seconds: 1.05,
    repeats: 1,
    motion: STILL,
    ailment: "poisoned",
    zones: (aim) =>
      THORN_SIDES.map((side, index) =>
        land(
          index === 0 ? 0.6 : 1.05,
          circle(pointAhead(aim.target, headingOf(aim) + Math.PI / 2, side), 1.05),
          { isThrown: true },
        ),
      ),
  },
  /** Hurts nobody. A strong blow stops it, as it stops any other. */
  mend: {
    nearest: 0,
    farthest: 6,
    windupSeconds: 1.1,
    seconds: 0.4,
    repeats: 1,
    motion: STILL,
    heals: { meters: 6, share: 0.35 },
    zones: () => [],
  },
} as const satisfies Record<string, AttackTraits>;
