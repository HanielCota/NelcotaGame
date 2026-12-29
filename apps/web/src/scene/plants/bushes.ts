import {
  disc,
  distanceToArea,
  KING_TREE,
  MAP_RADIUS,
  type Placement,
  scatter,
  type Spot,
  STONE_CIRCLE,
} from "@nelcota/game";
import { Group, MathUtils } from "three";

import { byChunk } from "../drawing/instances";
import { createLeafBall } from "../leaves/leaf-ball";
import { createLeafMasses } from "../leaves/leaf-masses";
import { createLeafPaint, GOLDEN_LEAVES, GREEN_LEAVES } from "../leaves/leaf-paint";

const LEAVES_PER_BALL = 70;
const ROOM_METERS = 0.9;
const HEDGE_METERS = 3; // the forest begins with low leaves, inside and outside the border
const GOLDEN_GROUND = { ...KING_TREE, radiusX: 24, radiusZ: 15 };

const BUSH: Placement[] = [
  { x: 0, y: 0.32, z: 0, scale: 0.75 },
  { x: 0.68, y: 0.2, z: 0.18, scale: 0.52 },
  { x: -0.55, y: 0.18, z: 0.3, scale: 0.48 },
];

function growsBush({ x, z, terrain, built, chance }: Spot): boolean {
  const room = Math.min(terrain.path, terrain.water, built);

  if (room < ROOM_METERS || distanceToArea(STONE_CIRCLE, x, z) < 2.6) {
    return false;
  }

  if (Math.hypot(x, z) > MAP_RADIUS - HEDGE_METERS) {
    return chance < 0.7;
  }

  const besideSomething = terrain.path < 2.2 || terrain.water < 1.8;

  return chance < (besideSomething ? 0.11 : 0.04);
}

export function createBushes(): Group {
  const bushes = new Group();
  const material = createLeafPaint();
  const spots = scatter({
    squareMeters: 1.9,
    key: 22,
    within: disc(0, 0, MAP_RADIUS + HEDGE_METERS),
    accept: growsBush,
  }).map(({ x, z, turn, size }) => ({ x, z, turn, scale: MathUtils.lerp(0.75, 1.3, size) }));
  const isGolden = ({ x, z }: Placement): boolean => distanceToArea(GOLDEN_GROUND, x, z) < 0;

  for (const [paint, chosen] of [
    [GREEN_LEAVES, spots.filter((spot) => !isGolden(spot))],
    [GOLDEN_LEAVES, spots.filter(isGolden)],
  ] as const) {
    const geometry = createLeafBall(paint, LEAVES_PER_BALL);

    for (const chunk of byChunk(chosen)) {
      bushes.add(...createLeafMasses({ geometry, material }, chunk, BUSH));
    }
  }

  return bushes;
}
