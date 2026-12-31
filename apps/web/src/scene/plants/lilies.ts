import {
  currentAt,
  disc,
  distanceToAreas,
  distanceToDeck,
  type GroundPoint,
  LAGOON,
  metersBetween,
  PIER,
  type Placement,
  scatter,
  type Spot,
  terrainAt,
} from "@nelcota/game";
import { Group } from "three";

import { createInstances, placeMatrix } from "../drawing/instances";
import { createRipples } from "../water/ripples";
import { metersToShore, WATER_LEVEL_METERS } from "../water/water-level";
import { createPadPaint, createPadShape, PAD_RADIUS } from "./lily-pad";
import { createWaterFlower, createWaterFlowerPaint, type FlowerColor } from "./water-flower";

const SMALLEST = 0.32;
const BIGGEST = 1.05;
const GAP_METERS = 0.16; // they float a little to each side and never touch
const SHORE_GAP_METERS = 0.35;
/** Where the water runs faster than this, from 0 to 1, no pad stays in its place. */
const CALM = 0.3;
const PIER_GAP_METERS = 0.45;

const FLOWER_CHANCE = 0.42;
const FLOWER_COLORS: FlowerColor[] = ["white", "pink"];
const SMALLEST_WITH_FLOWER = 0.5;
const FLOWER_LIFT_METERS = 0.02; // over the pad

/** Higher than the waves that move them, or the water would cover the small ones. */
const PAD_LEVEL_METERS = WATER_LEVEL_METERS + 0.025;

/** One pad on the water. */
export interface LilyPad extends GroundPoint {
  radius: number;
  turn: number;
  /** Null on the pads that only have the leaf. */
  flower: FlowerColor | null;
}

/** Few are very big, and the small ones fill the space between them. */
function radiusOf({ size }: Spot): number {
  return (SMALLEST + (BIGGEST - SMALLEST) * size ** 1.6) * PAD_RADIUS;
}

/** They grow in groups, so part of the water stays clean. */
function isInGroup({ x, z }: GroundPoint): boolean {
  return Math.sin(x * 0.55 + 1.2) + Math.sin(z * 0.62 - 0.4) + Math.sin((x + z) * 0.31) > 0.25;
}

/** Lilies like the still water of the lagoon, away from the brook that runs. */
function floats(spot: Spot): boolean {
  const { x, z, built, chance } = spot;
  const radius = radiusOf(spot);

  if (chance > 0.62 || !isInGroup(spot) || distanceToAreas(LAGOON, x, z) > -radius) {
    return false;
  }

  const current = currentAt(x, z);
  const isCalm = Math.hypot(current.x, current.z) < CALM;
  const isFree = isCalm && built > radius && distanceToDeck(PIER, spot) > radius + PIER_GAP_METERS;

  return isFree && metersToShore(terrainAt(x, z)) < -radius - SHORE_GAP_METERS;
}

function flowerOf({ chance }: Spot, radius: number): FlowerColor | null {
  const share = (chance * 97) % 1;

  if (radius < SMALLEST_WITH_FLOWER || share > FLOWER_CHANCE) {
    return null;
  }

  return FLOWER_COLORS[Math.floor((share / FLOWER_CHANCE) * FLOWER_COLORS.length)] ?? null;
}

/** The big pads choose first. A smaller one that would touch another does not grow. */
export function placeLilyPads(): LilyPad[] {
  const pads: LilyPad[] = [];
  const spots = scatter({ squareMeters: 0.8, key: 51, within: disc(-32, 5, 16), accept: floats });

  for (const spot of spots.toSorted((one, other) => other.size - one.size)) {
    const { x, z, turn } = spot;
    const radius = radiusOf(spot);
    const isFree = pads.every((pad) => metersBetween(spot, pad) > pad.radius + radius + GAP_METERS);

    if (isFree) {
      pads.push({ x, z, turn, radius, flower: flowerOf(spot, radius) });
    }
  }

  return pads;
}

/** The flower rests on its pad, a little away from where the ribs meet. */
function placeFlower({ x, z, turn, radius }: LilyPad): Placement {
  return {
    x: x + Math.sin(turn) * radius * 0.22,
    y: PAD_LEVEL_METERS + FLOWER_LIFT_METERS,
    z: z + Math.cos(turn) * radius * 0.22,
    turn,
    scale: 0.85 + radius * 0.45,
  };
}

export function createLilies(): Group {
  const lilies = new Group();
  const pads = placeLilyPads();
  const flowerPaint = createWaterFlowerPaint();

  lilies.add(
    createRipples(pads),
    createInstances(
      { geometry: createPadShape(), material: createPadPaint() },
      pads.map(({ x, z, turn, radius }) =>
        placeMatrix({ x, y: PAD_LEVEL_METERS, z, turn, scale: radius / PAD_RADIUS }),
      ),
    ),
  );

  for (const color of FLOWER_COLORS) {
    lilies.add(
      createInstances(
        { geometry: createWaterFlower(color), material: flowerPaint },
        pads.filter(({ flower }) => flower === color).map((pad) => placeMatrix(placeFlower(pad))),
      ),
    );
  }

  return lilies;
}
