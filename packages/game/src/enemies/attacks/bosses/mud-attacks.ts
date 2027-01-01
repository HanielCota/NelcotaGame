import { PUDDLE } from "../../ground/puddles";
import { type Aim, type AttackTraits, land, runOver, STILL, type Zone } from "../attack";
import { circle, ring } from "../shape";

const SLIDE_SECONDS = 0.6;
const SLIDE_BACK_AT = 1;
const SLIDE_BACK_WARNS_AT = 0.4;
const TRAIL_PUDDLES = 3;

const SPIT_SECONDS = 0.5;
const BURST_AT = 0.1;
const FRENZY_FLIGHT = 0.55;

/** Some of the pieces of a way leave mud, as far from each other as possible. */
function leaveTrail(pieces: readonly Zone[]): Zone[] {
  const muddy = new Set(
    Array.from({ length: TRAIL_PUDDLES }, (_, index) =>
      Math.floor(((index + 0.5) / TRAIL_PUDDLES) * pieces.length),
    ),
  );

  return pieces.map((piece, index) => (muddy.has(index) ? { ...piece, leaves: "puddle" } : piece));
}

/** All the mud that was on the ground jumps at the same time, and nobody is hurt twice by it. */
function burstAll({ spots = [] }: Aim): Zone[] {
  return spots.map((spot) => land(BURST_AT, circle(spot, PUDDLE.burstRadius), { share: 0.8 }));
}

/** The muddy one is quick, leaves mud everywhere, and then makes all of it burst. */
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
  /** Slides on its belly past somebody, leaves a trail of mud, and comes back by the same way. */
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
      ...leaveTrail(runOver(aim, { halfWidth: 1.2, startsAt: 0, seconds: SLIDE_SECONDS })),
      ...runOver(
        { from: aim.target, target: aim.from },
        { halfWidth: 1.2, startsAt: SLIDE_BACK_AT, seconds: SLIDE_SECONDS },
      ).map((zone) => ({ ...zone, warns: zone.landsAt - SLIDE_BACK_WARNS_AT })),
    ],
  },
  /** Spits three times, and aims again before each one. The mark is as big as the mud that stays. */
  mudSpit: {
    nearest: 0,
    farthest: 11,
    windupSeconds: 0.5,
    seconds: SPIT_SECONDS + 0.05,
    repeats: 3,
    motion: STILL,
    ailment: "poisoned",
    zones: ({ target }) => [
      land(SPIT_SECONDS, circle(target, PUDDLE.radius), {
        share: 0.5,
        isThrown: true,
        leaves: "puddle",
      }),
    ],
  },
  /** Croaks, and a second later all its mud bursts. */
  geysers: {
    nearest: 0,
    farthest: 14,
    windupSeconds: 0.9,
    seconds: 0.5,
    repeats: 1,
    motion: STILL,
    ailment: "poisoned",
    needsMud: true,
    sapsPoisoned: true,
    zones: burstAll,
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
  /** Its great moment begins: it leaps onto one person after another, and leaves mud under each leap. */
  mudFrenzy: {
    nearest: 0,
    farthest: Infinity,
    windupSeconds: 0.6,
    // The mud is on the ground before the next announcement, or the croak would miss the last one.
    seconds: FRENZY_FLIGHT + 0.05,
    repeats: 5,
    motion: { kind: "leap", meters: 2.6, seconds: FRENZY_FLIGHT },
    isHunt: true,
    zones: ({ target }) => [
      land(FRENZY_FLIGHT, circle(target, PUDDLE.radius), { share: 0.35, leaves: "puddle" }),
    ],
  },
  /** And then the loudest croak, and everything bursts. */
  greatCroak: {
    nearest: 0,
    farthest: Infinity,
    windupSeconds: 1.3,
    seconds: 0.5,
    repeats: 1,
    motion: STILL,
    ailment: "poisoned",
    needsMud: true,
    sapsPoisoned: true,
    zones: burstAll,
  },
} as const satisfies Record<string, AttackTraits>;
