import {
  type GroundPoint,
  headingTo,
  landOf,
  nextPhase,
  type Phase,
  smoothstep,
} from "@nelcota/game";

import type { PetPlace } from "../pets/chase";
import type { PetStep } from "../pets/troupe";

/**
 * What happens to the chestnut while everybody rests. It stays when the next phase is in the same
 * map. If not, Riquinho takes it to the next map, or into the hole of the last tree.
 */
export type Passage = "stays" | "flies" | "hides";

export function passageOf(phase: Phase): Passage {
  const next = nextPhase(phase);

  if (next === null || landOf(next) === landOf(phase)) {
    return "stays";
  }

  return nextPhase(next) === null ? "hides" : "flies";
}

/** In seconds, since the big boss fell. */
export const PASSAGE = {
  hops: 1.1,
  lands: 1.9,
  trunkRises: 2.3,
  trunkIsUp: 3.2,
  birdComes: 3,
  birdTakes: 4.2,
  birdLeaves: 4.8,
  birdIsGone: 6.8,
  kept: 6.9,
  isOver: 7.7,
} as const;

const HOVER = 1.7;
const HANGS = 0.36;
const NEXT_MOMENT_SECONDS = 0.02;

/** From the chestnut, in meters. */
const COMES_FROM = { x: 10, z: 1.5, height: 4.2 } as const;
const GOES_TO = { x: -4, z: -18, height: 5.5 } as const;
const TRUNK = { x: -4.6, z: -2.6 } as const;
const HOLE_HEIGHT = 1.35;

/** Behind the bird, in seconds, and beside its way, in meters. */
const CATS = [
  { late: 0.55, aside: -0.5 },
  { late: 0.85, aside: 0.55 },
] as const;
const CAT_LEAP = { meters: 1.05, half: 0.36 } as const;

/** In front of where he fell, so his body never hides it. */
export function chestnutSpot({ x, z }: GroundPoint): GroundPoint {
  return { x, z: z + 1.6 };
}

export function trunkSpot(fallen: GroundPoint): GroundPoint {
  const { x, z } = chestnutSpot(fallen);

  return { x: x + TRUNK.x, z: z + TRUNK.z };
}

type Spot = Omit<PetPlace, "heading">;

function mix(from: Spot, to: Spot, share: number): Spot {
  return {
    x: from.x + (to.x - from.x) * share,
    z: from.z + (to.z - from.z) * share,
    height: from.height + (to.height - from.height) * share,
  };
}

function flightAt(seconds: number, fallen: GroundPoint, passage: Passage): Spot {
  const nut = chestnutSpot(fallen);
  const above: Spot = { ...nut, height: HOVER + HANGS };
  const from: Spot = {
    x: nut.x + COMES_FROM.x,
    z: nut.z + COMES_FROM.z,
    height: COMES_FROM.height,
  };
  const away: Spot =
    passage === "hides"
      ? { ...trunkSpot(fallen), height: HOLE_HEIGHT }
      : { x: nut.x + GOES_TO.x, z: nut.z + GOES_TO.z, height: GOES_TO.height };
  const came = smoothstep(seconds, PASSAGE.birdComes, PASSAGE.birdTakes);
  const left = smoothstep(seconds, PASSAGE.birdLeaves, PASSAGE.birdIsGone);

  return left > 0 ? mix(above, away, left ** 1.2) : mix(from, above, came);
}

/** Null before he comes and after he leaves. */
export function birdOfPassage(
  seconds: number,
  fallen: GroundPoint,
  passage: Passage,
): PetStep | null {
  const isHere = seconds >= PASSAGE.birdComes && seconds < PASSAGE.birdIsGone;

  if (!isHere || passage === "stays") {
    return null;
  }

  const spot = flightAt(seconds, fallen, passage);
  const isStill = seconds >= PASSAGE.birdTakes && seconds < PASSAGE.birdLeaves;
  const size =
    passage === "hides"
      ? 1 - smoothstep(seconds, PASSAGE.birdIsGone - 0.25, PASSAGE.birdIsGone)
      : 1;

  return {
    ...spot,
    size,
    // While he laughs with it in his feet, everybody sees his face.
    heading: isStill
      ? 0
      : headingTo(spot, flightAt(seconds + NEXT_MOMENT_SECONDS, fallen, passage)),
  };
}

/** How loud he laughs at who came too late, from 0 to 1. */
export function laughOfPassage(seconds: number): number {
  return (
    smoothstep(seconds, PASSAGE.birdTakes, PASSAGE.birdTakes + 0.2) *
    (1 - smoothstep(seconds, PASSAGE.birdLeaves, PASSAGE.birdLeaves + 0.5))
  );
}

export interface CatStep {
  readonly place: PetStep | null;
  readonly leap: number;
}

/** They follow the way that he flew a moment before, leap when he takes it, and again into the hole. */
export function catOfPassage(
  index: number,
  { seconds, fallen, passage }: { seconds: number; fallen: GroundPoint; passage: Passage },
): CatStep {
  const { late, aside } = CATS[index % 2 === 0 ? 0 : 1];
  const then = seconds - late;
  const isHere = then >= PASSAGE.birdComes && then < PASSAGE.birdIsGone;

  if (!isHere || passage === "stays") {
    return { place: null, leap: 0 };
  }

  const leaps = [PASSAGE.birdTakes, ...(passage === "hides" ? [PASSAGE.birdIsGone] : [])];
  const leap = Math.max(...leaps.map((at) => 1 - ((then - at) / CAT_LEAP.half) ** 2), 0);
  const groundAt = (moment: number): GroundPoint => {
    const { x, z } = flightAt(moment, fallen, passage);
    const share = 1 - smoothstep(moment, PASSAGE.birdIsGone - 0.6, PASSAGE.birdIsGone);

    return { x: x + aside * share, z: z + 0.5 * share };
  };

  const spot = groundAt(then);
  const isInHole = passage === "hides" && then > PASSAGE.birdIsGone - 0.2;

  return {
    leap,
    place: {
      ...spot,
      height: leap * CAT_LEAP.meters,
      size: isInHole ? Math.max((PASSAGE.birdIsGone - then) / 0.2, 0.01) : 1,
      heading: headingTo(spot, groundAt(then + NEXT_MOMENT_SECONDS)),
    },
  };
}

export interface ChestnutStep {
  readonly x: number;
  readonly z: number;
  readonly height: number;
  readonly size: number;
}

/** It hops out of who fell, and then goes with Riquinho, or with who is looking. */
export function chestnutOfPassage(
  seconds: number,
  { fallen, passage, eyes }: { fallen: GroundPoint; passage: Passage; eyes: GroundPoint },
): ChestnutStep | null {
  if (seconds < PASSAGE.hops || seconds >= PASSAGE.isOver) {
    return null;
  }

  const nut = chestnutSpot(fallen);
  const hop = smoothstep(seconds, PASSAGE.hops, PASSAGE.lands);
  const rest: Spot = {
    ...mix({ ...fallen, height: 0.6 }, { ...nut, height: HOVER }, hop),
  };
  const height = rest.height + Math.sin(hop * Math.PI) * 1.6;

  if (passage === "stays") {
    const kept = smoothstep(seconds, PASSAGE.kept, PASSAGE.isOver);

    return { ...mix({ ...rest, height }, { ...eyes, height: 1.2 }, kept), size: hop * (1 - kept) };
  }

  if (seconds < PASSAGE.birdTakes) {
    return { ...rest, height, size: hop };
  }

  const bird = birdOfPassage(seconds, fallen, passage);

  return bird === null
    ? null
    : { x: bird.x, z: bird.z, height: bird.height - HANGS, size: bird.size ?? 1 };
}
