import { disc, type GroundPoint, MAP_RADIUS, scatter, type Spot } from "@nelcota/game";
import { Group, IcosahedronGeometry, MathUtils, Vector3 } from "three";

import { byChunk, createInstances, placeMatrix } from "../drawing/instances";
import { createOutlines } from "../drawing/paint/outline";
import { createToonPaint } from "../drawing/paint/toon";

interface PebbleLook {
  readonly tones: readonly string[];
  readonly lies: (spot: Spot) => boolean;
}

/** Loose stones stay in the dust of the quarry and where the water left them. */
function lies({ terrain, built, chance }: Spot): boolean {
  if (built < 0.2) {
    return false;
  }

  if (terrain.soil < -0.5) {
    return chance < 0.13;
  }

  const isOnTheBank = Math.abs(terrain.water - 0.25) < 0.3 && terrain.soil < 0.3;

  return isOnTheBank && terrain.path > 0.6 && chance < 0.2;
}

/** A small stone with flat sides, a little different from a ball. */
function createPebble(): IcosahedronGeometry {
  const pebble = new IcosahedronGeometry(1, 1);
  const corners = pebble.getAttribute("position");
  const corner = new Vector3();

  for (let index = 0; index < corners.count; index += 1) {
    corner.fromBufferAttribute(corners, index);

    // The same corner belongs to many triangles, so its place decides how much it moves.
    const place = Math.round((corner.x * 7 + corner.y * 13 + corner.z * 29) * 100);

    corner.multiplyScalar(0.8 + MathUtils.seededRandom(place + 9000) * 0.3);
    corners.setXYZ(index, corner.x, corner.y * 0.62, corner.z);
  }

  pebble.computeVertexNormals();

  return pebble;
}

/** The stones of the farm. */
export const FIELD_PEBBLES: PebbleLook = { tones: ["#b3aa98", "#a39c8e", "#c2b8a2"], lies };

/** What the sea brought and left where the sand is wet. */
export const SHELLS: PebbleLook = {
  tones: ["#fff1e2", "#f6b9a6", "#f2d8b8", "#e79a86"],
  lies: ({ terrain, built, chance }) =>
    built > 0.2 &&
    terrain.soil < 0.3 &&
    terrain.path > 0.2 &&
    terrain.water > 0.2 &&
    chance < (terrain.water < 3 ? 0.1 : 0.008),
};

/** Red stones all over the dry land, and more of them on the rock. */
export const DRY_PEBBLES: PebbleLook = {
  tones: ["#8a5a48", "#a2705a", "#6f4a44"],
  lies: ({ terrain, built, chance }) =>
    built > 0.2 &&
    terrain.path > 0.3 &&
    terrain.water > 0.2 &&
    chance < (terrain.soil < -0.5 ? 0.13 : 0.035),
};

export function createPebbles(middle: GroundPoint, look: PebbleLook): Group {
  const pebbles = new Group();
  const pebble = createPebble();
  const stone = { geometry: pebble, material: createToonPaint({}), tones: look.tones };
  const spots = scatter({
    squareMeters: 1.3,
    key: 71,
    within: disc(middle.x, middle.z, MAP_RADIUS),
    accept: look.lies,
  });

  for (const chunk of byChunk(spots)) {
    const places = chunk.map(({ x, z, turn, size }) =>
      placeMatrix({ x, y: 0.02, z, turn, scale: 0.09 + size * size * 0.2 }),
    );

    pebbles.add(createOutlines(pebble, places), createInstances(stone, places));
  }

  return pebbles;
}
