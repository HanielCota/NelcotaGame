import {
  CHESTNUT_PHASES,
  FINALE,
  FINALE_ALTAR,
  type GroundPoint,
  LANDS,
  smoothstep,
} from "@nelcota/game";

import { birdAt, catAt, type CatName, CHASE_MIDDLE, type PetPlace } from "../pets/chase";
import type { PetStep } from "../pets/troupe";
import type { ShownFinale } from "../shown-fight";
import type { ChestnutStep } from "./passage-path";

const HOLES = CHESTNUT_PHASES.length;
const HOLE_REACH = 1.12;

/** Each one falls into its hole at the end of its own time. */
const FALL = { seconds: 0.55, height: 2.6 } as const;
const IN_THE_HOLE = 0.16;

const SEED = { appears: 2.1, arrives: 3.1, height: 1.5, arc: 3.5 } as const;

/** In seconds, since somebody planted the seed. */
export const BLOOM = {
  planted: 0.8,
  beam: 1.8,
  grows: 1,
  isGrown: 3.1,
  petsCome: 3,
  petsAreHere: 5.4,
} as const;

/** The ring of their round has to be bigger here than at the ranch. */
const AROUND_THE_TREE = 2.4;
const FROM_FAR = 7;
/** The camera is far from them, so they are bigger. */
const PET_SIZE = 1.5;

/** The first hole is in the north, and the others follow the sun. */
export function holeAt(index: number): GroundPoint {
  const turn = (index / HOLES) * Math.PI * 2;

  return {
    x: FINALE_ALTAR.x + Math.sin(turn) * HOLE_REACH,
    z: FINALE_ALTAR.z - Math.cos(turn) * HOLE_REACH,
  };
}

/** Null while the group still holds it. */
export function chestnutInAltar(index: number, finale: ShownFinale): ChestnutStep | null {
  const spot = holeAt(index);

  if (finale.stage !== "altar") {
    return { ...spot, height: IN_THE_HOLE, size: 1 };
  }

  const lands = (index + 1) * FINALE.fitSeconds;
  const share = smoothstep(finale.seconds, lands - FALL.seconds, lands);

  if (share === 0 || finale.steps === 0) {
    return null;
  }

  return {
    ...spot,
    height: IN_THE_HOLE + (1 - share ** 2) * FALL.height,
    size: Math.min(share * 4, 1),
  };
}

/** How strong the light of each hole is, from 0 to 1. On the fifth one, all of them go out. */
export function lightOfHole(index: number, { stage, seconds }: ShownFinale): number {
  switch (stage) {
    case "altar":
      return smoothstep(
        seconds,
        (index + 1) * FINALE.fitSeconds - 0.05,
        (index + 1) * FINALE.fitSeconds + 0.2,
      );
    case "waking":
      return 1 - smoothstep(seconds, 0, 0.15);
    case "fight":
      return 0;
    case "seed":
      return 0.35 * smoothstep(seconds, SEED.arrives, SEED.arrives + 0.6);
    case "bloom":
      // The tree takes all the colors with it.
      return (
        (0.35 + 0.65 * smoothstep(seconds, 0, BLOOM.planted)) *
        (1 - smoothstep(seconds, BLOOM.grows, BLOOM.isGrown))
      );
  }
}

/** From where he fell to the middle of the altar, and then into the ground. */
export function seedAt({ stage, seconds }: ShownFinale): ChestnutStep | null {
  const { cajuBravo: from = FINALE_ALTAR } = LANDS.heart.bossSpots;
  const isWaiting = stage === "seed" && seconds >= SEED.appears;
  const isGoingIn = stage === "bloom" && seconds < BLOOM.planted;

  if (!isWaiting && !isGoingIn) {
    return null;
  }

  if (isGoingIn) {
    const left = 1 - smoothstep(seconds, 0, BLOOM.planted);

    return { ...FINALE_ALTAR, height: SEED.height * left, size: 0.4 + left * 0.6 };
  }

  const share = smoothstep(seconds, SEED.appears, SEED.arrives);

  return {
    x: from.x + (FINALE_ALTAR.x - from.x) * share,
    z: from.z + (FINALE_ALTAR.z - from.z) * share,
    height: SEED.height * share + Math.sin(share * Math.PI) * SEED.arc,
    size: Math.min(0.4 + share, 1),
  };
}

/** Grows past its size and comes back to it, as something alive. */
export function treeSizeAt(seconds: number): number {
  const share = smoothstep(seconds, BLOOM.grows, BLOOM.isGrown);

  return share + Math.sin(share * Math.PI) * 0.12 * share;
}

function aroundTheTree({ x, z, ...place }: PetPlace, seconds: number): PetStep | null {
  if (seconds < BLOOM.petsCome) {
    return null;
  }

  const share = smoothstep(seconds, BLOOM.petsCome, BLOOM.petsAreHere);
  const away = AROUND_THE_TREE + (1 - share) * FROM_FAR;

  return {
    ...place,
    size: PET_SIZE,
    x: FINALE_ALTAR.x + (x - CHASE_MIDDLE.x) * away,
    z: FINALE_ALTAR.z + (z - CHASE_MIDDLE.z) * away,
  };
}

/** They come from the dark in a round that gets smaller, and then never stop. */
export function birdAtTree(seconds: number): PetStep | null {
  return aroundTheTree(birdAt(seconds), seconds);
}

export function catAtTree(seconds: number, cat: CatName): PetStep | null {
  return aroundTheTree(catAt(seconds, cat), seconds);
}
