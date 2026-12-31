import { distanceToArea, STONE_CIRCLE, type Sunflower, type SunflowerKind } from "@nelcota/game";

import type { FlowerBed } from "../plants/flowers";

/** A flower where a butterfly rests, and to where it leaves. */
export interface Perch {
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly turn: number;
}

type Place = Omit<Perch, "turn">;

/** The open flower of each model. A bud and a flower that looks down have no place to rest. */
const OPEN_FLOWERS: Partial<Record<SunflowerKind, Place>> = {
  proud: { x: 0.02, y: 1.62, z: 0 },
  twins: { x: -0.25, y: 1.2, z: -0.04 },
};
const BUNCH_TOP = 0.42;

/** One butterfly for this many bunches, so there are some in each view and never a cloud. */
const BUNCHES_PER_BUTTERFLY = 14;

/** More than a radian from one to the next, so neighbours do not leave to the same side. */
const TURN_STEP = 2.4;

/** The last fight needs a clean view. */
const METERS_FROM_CIRCLE = 3;

function onSunflower({ kind, x, z, turn, scale }: Sunflower): Place[] {
  const flower = OPEN_FLOWERS[kind];

  if (flower === undefined) {
    return [];
  }

  const across = Math.cos(turn) * flower.x + Math.sin(turn) * flower.z;
  const along = Math.cos(turn) * flower.z - Math.sin(turn) * flower.x;

  return [{ x: x + across * scale, y: flower.y * scale, z: z + along * scale }];
}

/** Where the butterflies live: on every open sunflower, and here and there in the meadow. */
export function choosePerches(
  sunflowers: readonly Sunflower[],
  beds: readonly FlowerBed[],
): Perch[] {
  const bunches = beds
    .flatMap(({ places }) => places)
    .filter(({ x, z }) => distanceToArea(STONE_CIRCLE, x, z) > METERS_FROM_CIRCLE);
  const inTheMeadow = bunches
    .filter((_, index) => index % BUNCHES_PER_BUTTERFLY === 0)
    .map(({ x, z, scale }) => ({ x, y: BUNCH_TOP * scale, z }));

  return [...sunflowers.flatMap(onSunflower), ...inTheMeadow].map((place, index) => ({
    ...place,
    turn: index * TURN_STEP,
  }));
}
