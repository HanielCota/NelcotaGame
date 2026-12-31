import { type Land, landmarksOf } from "@nelcota/game";
import { Group } from "three";
import { positionWorld } from "three/tsl";

import { pause } from "../drawing/pause";
import { createFire } from "../effects/fire";
import { createSmoke } from "../effects/smoke";
import { createDecks } from "../props/decks";
import { createFences } from "../props/fence";
import { createFurniture } from "../props/furniture";
import { createEarth, createGround } from "../terrain/ground";
import type { GroundPaint } from "../terrain/ground-color";
import { prepareHeightField } from "../terrain/height-field";
import { readTerrain, type TerrainHere } from "../terrain/terrain-mask";
import { type GroundTile, tilesOfGround } from "../terrain/tiles";
import { createCashewTrees } from "../trees/cashew-tree";
import { createCrownPainter } from "../trees/crown";
import { createWater } from "../water/water";
import { loadWaterPattern } from "../water/water-pattern";

/** Somebody may be playing while a land is made, so it is made a little at a time. */
const TILES_AT_ONCE = 6;

async function createSlowGround(tiles: GroundTile[], paint: GroundPaint): Promise<Group> {
  const ground = new Group();
  const earth = createEarth(paint.ground, paint.glow);

  for (let first = 0; first < tiles.length; first += TILES_AT_ONCE) {
    // eslint-disable-next-line no-await-in-loop -- the pause between the pieces is the point
    await pause();
    ground.add(createGround(tiles.slice(first, first + TILES_AT_ONCE), earth));
  }

  return ground;
}

function createHearth(land: Land): Group {
  const hearth = new Group();
  const [house] = landmarksOf(land, "house");
  const [fire] = landmarksOf(land, "campfire");

  if (house !== undefined && fire !== undefined) {
    hearth.add(createFire(fire), ...createSmoke(house, fire));
  }

  return hearth;
}

/** What every land has: its ground, its water, its cashew trees and what people built on it. */
export async function createLandBase(
  land: Land,
  paintGround: (here: TerrainHere) => GroundPaint,
): Promise<{ group: Group; paint: GroundPaint }> {
  const tiles = tilesOfGround(land.middle);

  await prepareHeightField(land.name);

  const [terrain, pattern, furniture, trees] = await Promise.all([
    readTerrain(land.middle),
    loadWaterPattern(),
    createFurniture(land),
    createCashewTrees(land, createCrownPainter()),
  ]);
  const paint = paintGround(terrain.terrainOf(positionWorld.xz));
  const group = new Group();

  group.add(await createSlowGround(tiles, paint), createWater(tiles, terrain, pattern));
  group.add(furniture, trees, createDecks(land), createFences(land), createHearth(land));

  return { group, paint };
}
