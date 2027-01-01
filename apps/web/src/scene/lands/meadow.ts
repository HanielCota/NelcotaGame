import {
  CAMPFIRE,
  disc,
  HOUSE,
  LANDS,
  MAP_RADIUS,
  MARSH,
  STONE_CIRCLE,
  SUNFLOWERS,
  WATERFALL,
} from "@nelcota/game";
import { Group, type Object3D } from "three";
import { float, positionWorld } from "three/tsl";

import { asDecoration } from "../drawing/instances";
import { fallingLeaves, fireflies } from "../drawing/season";
import { createButterflies } from "../effects/butterflies";
import { choosePerches } from "../effects/butterfly-perches";
import { createDriftingLeaves, createFireflies } from "../effects/drifting";
import { createFire } from "../effects/fire";
import { createSmoke } from "../effects/smoke";
import { createBushes } from "../plants/bushes";
import { createCattails } from "../plants/cattails";
import { createFallenLeaves } from "../plants/fallen-leaves";
import { createFlowers, growFlowers } from "../plants/flowers";
import { createGrass, FARM_GRASS } from "../plants/grass";
import { createLilies } from "../plants/lilies";
import { createSunflowers } from "../plants/sunflowers";
import { createDecks } from "../props/decks";
import { createFences } from "../props/fence";
import { createFurniture } from "../props/furniture";
import { createPartyFlags } from "../props/party-flags";
import { createPaving } from "../stones/paving";
import { createPebbles, FIELD_PEBBLES } from "../stones/pebbles";
import { createEarth, createGround } from "../terrain/ground";
import { paintGround } from "../terrain/ground-color";
import { readTerrain, type TerrainMask } from "../terrain/terrain-mask";
import { type GroundTile, tilesOfGround } from "../terrain/tiles";
import { createBuritis } from "../trees/buriti";
import { createCashewTrees } from "../trees/cashew-tree";
import { createCrownPainter } from "../trees/crown";
import { createForest } from "../trees/forest";
import { createKingTree } from "../trees/king-tree";
import { createWater } from "../water/water";
import { loadWaterPattern } from "../water/water-pattern";
import { createWaterfall } from "../water/waterfall";
import { holdStill } from "./hold-still";
import { createMine } from "./mine/mine";
import { createQuarry } from "./quarry/quarry";

const WHOLE_MAP = disc(0, 0, MAP_RADIUS);

/** What floats in the air: always in its own place, and everywhere when the phase asks for it. */
function createAir(): Group {
  const air = new Group();

  air.add(
    createDriftingLeaves({ area: STONE_CIRCLE, count: 46, share: float(1) }),
    createDriftingLeaves({ area: WHOLE_MAP, count: 600, share: fallingLeaves }),
    createFireflies({ area: MARSH, count: 42, share: float(1) }),
    createFireflies({ area: WHOLE_MAP, count: 600, share: fireflies }),
  );

  return air;
}

/** Only the material needs the ground. Its texture can arrive while the map is being read. */
async function createWetLand(
  tiles: GroundTile[],
): Promise<{ terrain: TerrainMask; water: Object3D[] }> {
  const [terrain, pattern] = await Promise.all([readTerrain(), loadWaterPattern()]);

  const water = [createWater(tiles, terrain, pattern), createWaterfall(WATERFALL, pattern)];

  return { terrain, water };
}

/** Everything of the Campina do Orvalho that is there before the players arrive. */
export async function createMeadow(): Promise<Group> {
  const land = LANDS.meadow;
  const paintCrown = createCrownPainter();
  const tiles = tilesOfGround();
  const [{ terrain, water }, ...models] = await Promise.all([
    createWetLand(tiles),
    createFurniture(land),
    createCashewTrees(land, paintCrown),
    createKingTree(paintCrown),
    createSunflowers(),
  ]);

  const paint = paintGround(terrain.terrainOf(positionWorld.xz));
  const grass = await createGrass(paint.meadow, FARM_GRASS);
  const beds = growFlowers();
  const meadow = new Group();

  meadow.add(createGround(tiles, createEarth(paint.ground)), createPaving());
  meadow.add(createPebbles(land.middle, FIELD_PEBBLES));
  meadow.add(...[grass, createFlowers(beds), createFallenLeaves(), createAir()].map(asDecoration));
  meadow.add(createLilies(), createCattails(), createBushes(), createForest(), createBuritis());
  meadow.add(createDecks(land), createFences(land), createPartyFlags(), ...water, ...models);
  meadow.add(createQuarry(land), createMine(land));
  meadow.add(createFire(CAMPFIRE), ...createSmoke(HOUSE, CAMPFIRE));
  meadow.add(asDecoration(createButterflies(choosePerches(SUNFLOWERS, beds))));

  holdStill(meadow);

  return meadow;
}
