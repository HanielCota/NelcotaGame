import { disc, MAP_RADIUS, scatter, type Spot } from "@nelcota/game";
import { Group } from "three";

import { createSpread, placeMatrix } from "../drawing/instances";
import { createBunch, createPetalPaint, type FlowerKind } from "./flower-shape";

const FLOWERS_PER_BUNCH = 5;
const COMMON = { radius: 0.095, heartSize: 0.34 };

const KINDS: (FlowerKind & { key: number })[] = [
  { ...COMMON, petal: "#fffbee", heart: "#f2b632", petals: 8, key: 11 },
  { ...COMMON, petal: "#f6c944", heart: "#c97a26", petals: 6, key: 12 },
  { ...COMMON, petal: "#e58aa6", heart: "#f7d774", petals: 5, key: 13 },
  { ...COMMON, petal: "#a68be0", heart: "#f7e08a", petals: 5, key: 14 },
];

/** Flowers grow in patches: the same slow wave decides where each kind lives. */
function growsHere(key: number): (spot: Spot) => boolean {
  return ({ x, z, terrain, built, paved, chance }) => {
    if (terrain.path < 0.35 || terrain.water < 0.6 || built < 0.3 || paved || terrain.gold > 0.3) {
      return false;
    }

    const patch = Math.sin(x * 0.31 + key * 2.1) + Math.sin(z * 0.37 + key * 1.3);
    const besidePath = terrain.path < 1.6 ? 0.1 : 0;

    return chance < Math.max(patch - 1.05, 0) * 0.75 + besidePath;
  };
}

export function createFlowers(): Group {
  const flowers = new Group();
  const petals = createPetalPaint(0.03);

  for (const { key, ...kind } of KINDS) {
    flowers.add(
      createSpread(
        {
          geometry: createBunch(kind, FLOWERS_PER_BUNCH, key),
          material: petals,
          castShadow: false,
        },
        scatter({
          squareMeters: 1.1,
          key,
          within: disc(0, 0, MAP_RADIUS),
          accept: growsHere(key),
        }),
        ({ x, z, turn, size }) => placeMatrix({ x, z, turn, scale: 0.85 + size * 0.5 }),
      ),
    );
  }

  return flowers;
}
