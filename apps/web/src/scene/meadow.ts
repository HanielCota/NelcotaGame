import { disc, MAP_RADIUS, MARSH, STONE_CIRCLE, SUNFLOWERS } from "@nelcota/game";
import { Group } from "three";
import { float, positionWorld } from "three/tsl";

import { fallingLeaves, fireflies } from "./drawing/season";
import { createButterflies } from "./effects/butterflies";
import { choosePerches } from "./effects/butterfly-perches";
import { createDriftingLeaves, createFireflies } from "./effects/drifting";
import { createFire } from "./effects/fire";
import { createSmoke } from "./effects/smoke";
import { createBushes } from "./plants/bushes";
import { createCattails } from "./plants/cattails";
import { createFallenLeaves } from "./plants/fallen-leaves";
import { createFlowers, growFlowers } from "./plants/flowers";
import { createGrass } from "./plants/grass";
import { createLilies } from "./plants/lilies";
import { createSunflowers } from "./plants/sunflowers";
import { createDecks } from "./props/decks";
import { createFences } from "./props/fence";
import { createFurniture } from "./props/furniture";
import { createPartyFlags } from "./props/party-flags";
import { createPaving } from "./stones/paving";
import { createPebbles } from "./stones/pebbles";
import { createGround } from "./terrain/ground";
import { paintGround } from "./terrain/ground-color";
import { readTerrain } from "./terrain/terrain-mask";
import { tilesOfGround } from "./terrain/tiles";
import { createBuritis } from "./trees/buriti";
import { createCashewTrees } from "./trees/cashew-tree";
import { createCrownPainter } from "./trees/crown";
import { createForest } from "./trees/forest";
import { createKingTree } from "./trees/king-tree";
import { createWater } from "./water/water";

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

/** Everything of the Campina do Orvalho that is there before the players arrive. */
export async function createMeadow(): Promise<Group> {
  const paintCrown = createCrownPainter();
  const terrain = readTerrain();
  const tiles = tilesOfGround();
  const models = await Promise.all([
    createWater(tiles, terrain),
    createFurniture(),
    createCashewTrees(paintCrown),
    createKingTree(paintCrown),
    createSunflowers(),
  ]);

  const paint = paintGround(terrain.terrainOf(positionWorld.xz));
  const beds = growFlowers();
  const meadow = new Group();

  meadow.add(createGround(tiles, paint.ground), createPaving(), createPebbles());
  meadow.add(createGrass(paint.meadow), createFlowers(beds), createFallenLeaves());
  meadow.add(createLilies(), createCattails(), createBushes(), createForest(), createBuritis());
  meadow.add(createDecks(), createFences(), createPartyFlags(), ...models);
  meadow.add(createFire(), ...createSmoke(), createAir());
  meadow.add(createButterflies(choosePerches(SUNFLOWERS, beds)));

  return meadow;
}
