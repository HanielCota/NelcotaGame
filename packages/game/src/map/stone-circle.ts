import { smoothstep } from "../geometry/blend";
import { createChance } from "../geometry/chance";
import { noiseAt } from "../geometry/noise";
import { type Placement, pointAhead } from "../geometry/shapes";
import { STONE_CIRCLE } from "./places";

/** The round slab in the middle, with the carved sun. */
export const SUN_SLAB_RADIUS = 2.4;

const RINGS = 6;
const RING_METERS = (STONE_CIRCLE.radiusX - SUN_SLAB_RADIUS) / RINGS;
const SLABS_IN_FIRST_RING = 7;
const MORE_SLABS_PER_RING = 5;
const GAP_METERS = 0.1; // half of the grass between two slabs
const LOST_SLABS = 0.62; // how many are gone at the border, where nobody took care of them
const WAY_HALF_METERS = 1.9; // the ways to the middle keep all of their slabs

const STONE_PLACES = 16;
const STONES_REACH = STONE_CIRCLE.radiusX + 1.1;

/** Places without a stone: the three entrances, and the north, for the face of the King Cashew Tree. */
const OPEN_PLACES = new Set([0, 4, 8, 12]);

/** One piece of the floor, between two circles and two angles. */
export interface Slab {
  inner: number;
  outer: number;
  from: number;
  to: number;
  /** From 0 to 1, always the same for the same slab. */
  tone: number;
}

/** Meters from a slab to the closest of the four ways that cross in the middle. */
function metersToWay({ inner, outer, from, to }: Slab): number {
  const reach = (inner + outer) / 2;
  const angle = (from + to) / 2;

  return Math.min(Math.abs(Math.cos(angle)), Math.abs(Math.sin(angle))) * reach;
}

/** The slabs were lost in groups, where the ground gave way, and not one here and one there. */
function isLost(slab: Slab, chance: number): boolean {
  if (metersToWay(slab) < WAY_HALF_METERS) {
    return false;
  }

  const angle = (slab.from + slab.to) / 2;
  const holes = noiseAt(Math.cos(angle) * slab.outer * 0.3, 11, Math.sin(angle) * slab.outer * 0.3);
  const border = smoothstep(slab.inner, 5, STONE_CIRCLE.radiusX);

  return chance < border * (LOST_SLABS + holes * 2.2);
}

interface Ring {
  /** Where the first slab starts, in slabs. */
  shift: number;
  slabs: (Slab | null)[];
}

function createRing(ring: number): Ring {
  const count = SLABS_IN_FIRST_RING + MORE_SLABS_PER_RING * ring;
  const inner = SUN_SLAB_RADIUS + RING_METERS * ring;
  const outer = inner + RING_METERS;
  const shift = createChance(700 + ring)();

  const slabs = Array.from({ length: count }, (_, index) => {
    const chance = createChance(ring * 100 + index + 1);
    const tone = chance();

    const from = ((index + shift) / count) * Math.PI * 2;
    const slab = { inner, outer, from, to: from + (Math.PI * 2) / count, tone };

    return isLost(slab, chance()) ? null : slab;
  });

  return { shift, slabs };
}

const rings = Array.from({ length: RINGS }, (_, ring) => createRing(ring));

export const SLABS: Slab[] = rings.flatMap(({ slabs }) => slabs.filter((slab) => slab !== null));

/** On a slab, where nothing grows. The grass stays between them. */
export function isPaved(x: number, z: number): boolean {
  const fromMiddleX = x - STONE_CIRCLE.x;
  const fromMiddleZ = z - STONE_CIRCLE.z;
  const reach = Math.hypot(fromMiddleX, fromMiddleZ);

  if (reach < SUN_SLAB_RADIUS) {
    return true;
  }

  const ring = rings[Math.floor((reach - SUN_SLAB_RADIUS) / RING_METERS)];

  if (ring === undefined) {
    return false;
  }

  const count = ring.slabs.length;
  const turns = Math.atan2(fromMiddleZ, fromMiddleX) / (Math.PI * 2) + 1;
  const place = turns * count - ring.shift;
  const slab = ring.slabs[Math.floor(place) % count] ?? null;

  if (slab === null) {
    return false;
  }

  const beside = Math.min(place % 1, 1 - (place % 1)) * (slab.to - slab.from) * reach;

  return Math.min(beside, reach - slab.inner, slab.outer - reach) > GAP_METERS;
}

/** The old stones around the floor. All of them look at the carved sun. */
export const STANDING_STONES: Required<Pick<Placement, "x" | "z" | "turn" | "scale">>[] =
  Array.from({ length: STONE_PLACES }, (_, place) => place)
    .filter((place) => !OPEN_PLACES.has(place))
    .map((place) => {
      const heading = (place / STONE_PLACES) * Math.PI * 2;

      return {
        ...pointAhead(STONE_CIRCLE, heading, STONES_REACH),
        turn: heading + Math.PI,
        scale: 0.85 + createChance(place + 40)() * 0.35,
      };
    });
