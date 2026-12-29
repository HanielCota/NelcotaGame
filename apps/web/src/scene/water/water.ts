import { type InstancedMesh, Matrix4, PlaneGeometry } from "three";
import { mix, positionWorld, smoothstep } from "three/tsl";
import { MeshLambertNodeMaterial } from "three/webgpu";

import { DRAW_ORDER } from "../drawing/draw-order";
import { createInstances } from "../drawing/instances";
import type { TerrainMask } from "../terrain/terrain-mask";
import { type GroundTile, TILE_METERS } from "../terrain/tiles";
import { paintClearWater } from "./clear-water";
import { paintMarshWater } from "./marsh-water";
import { WATER_LEVEL_METERS } from "./water-level";
import { loadWaterPattern, type WaterPattern } from "./water-pattern";

function createWaterMaterial(
  { terrainOf, waterOf }: TerrainMask,
  pattern: WaterPattern,
): MeshLambertNodeMaterial {
  const place = positionWorld.xz;
  const here = waterOf(place);
  const point = { ...here, place, away: here.shore.negate().max(0) };
  const isMarsh = smoothstep(0.3, 0.7, terrainOf(place).soil);

  return new MeshLambertNodeMaterial({
    colorNode: mix(paintClearWater(point, pattern), paintMarshWater(point, pattern), isMarsh),
  });
}

/** Flat sheets below the ground, only in the tiles where it goes down and shows them. */
export async function createWater(tiles: GroundTile[], mask: TerrainMask): Promise<InstancedMesh> {
  const pattern = await loadWaterPattern();
  const sheet = new PlaneGeometry(TILE_METERS, TILE_METERS).rotateX(-Math.PI / 2);
  const places = tiles
    .filter(({ isWet }) => isWet)
    .map(({ x, z }) =>
      new Matrix4().makeTranslation(x + TILE_METERS / 2, WATER_LEVEL_METERS, z + TILE_METERS / 2),
    );
  const water = createInstances(
    { geometry: sheet, material: createWaterMaterial(mask, pattern), castShadow: false },
    places,
  );

  water.renderOrder = DRAW_ORDER.water;

  return water;
}
