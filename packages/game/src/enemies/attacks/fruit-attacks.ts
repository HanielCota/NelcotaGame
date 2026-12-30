import { type AttackTraits, land, STILL } from "./attack";
import { circle } from "./shape";

/** What the fruits of the trees do. Each one has a single attack. */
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
} as const satisfies Record<string, AttackTraits>;
