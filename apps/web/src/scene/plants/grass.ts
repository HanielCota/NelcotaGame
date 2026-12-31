import { disc, type GroundPoint, MAP_RADIUS, scatterByRow, type Spot } from "@nelcota/game";
import { BufferGeometry, Float32BufferAttribute, type Group } from "three";
import { attribute, mix, positionLocal, vec3 } from "three/tsl";
import type { MeshLambertNodeMaterial, Node } from "three/webgpu";

import { createSpread, placeMatrix } from "../drawing/instances";
import { windPush } from "../drawing/motion/wind";
import { createFlatPaint } from "../drawing/paint/toon";
import { doInPieces } from "../drawing/pause";

const SQUARE_METERS = 0.4;
const BLADES = 6;
const BLADE_WIDTH_METERS = 0.055;

const GRASS_BEHIND_THE_TREES_METERS = 6;

interface GrassPlan {
  readonly middle: GroundPoint;
  readonly grows: (spot: Spot) => boolean;
}

function growsOnTheFarm({ terrain, built, paved, chance }: Spot): boolean {
  if (paved || terrain.path < 0.12 || built < -0.4 || terrain.water < 0.5 || terrain.gold > 0.45) {
    return false;
  }

  // More on the edges of the paths and of the river, less in the open.
  const besideEdge = Math.min(terrain.path, terrain.water) < 0.7;

  return chance < (besideEdge ? 0.95 : 0.6);
}

export const FARM_GRASS: GrassPlan = { middle: { x: 0, z: 0 }, grows: growsOnTheFarm };

/** On the beach it grows only where it holds the sand, with a few tufts lost around. */
export function growsOnSand({ terrain, built, chance }: Spot): boolean {
  if (terrain.path < 0.12 || built < -0.4 || terrain.water < 1.4 || terrain.soil > 0.3) {
    return false;
  }

  return chance < (terrain.soil < -0.55 ? 0.6 : 0.006);
}

/** Dry straw that survived, away from the fire. */
export function growsInTheDry({ terrain, built, chance }: Spot): boolean {
  if (terrain.path < 0.12 || built < -0.4 || terrain.water < 0.5 || Math.abs(terrain.soil) > 0.3) {
    return false;
  }

  return chance < (Math.min(terrain.path, terrain.water) < 0.8 ? 0.3 : 0.07);
}

/** A tuft of blades that open to every side. Each blade is a strip that ends in a point. */
function createTuft(): BufferGeometry {
  const positions: number[] = [];
  const heights: number[] = [];

  for (let blade = 0; blade < BLADES; blade += 1) {
    const angle = (blade / BLADES) * Math.PI * 2 + (blade % 2) * 0.5;
    const height = 0.2 + (blade % 3) * 0.075;
    const lean = 0.09 + (blade % 2) * 0.07;
    const [outX, outZ] = [Math.cos(angle), Math.sin(angle)];
    const [sideX, sideZ] = [-outZ * BLADE_WIDTH_METERS, outX * BLADE_WIDTH_METERS];

    const root = [outX * 0.05, 0, outZ * 0.05] as const;
    const bend = [outX * (0.05 + lean * 0.4), height * 0.6, outZ * (0.05 + lean * 0.4)] as const;
    const tip = [outX * (0.05 + lean), height, outZ * (0.05 + lean)] as const;

    const rootLeft = [root[0] - sideX * 0.5, 0, root[2] - sideZ * 0.5];
    const rootRight = [root[0] + sideX * 0.5, 0, root[2] + sideZ * 0.5];
    const bendLeft = [bend[0] - sideX * 0.4, bend[1], bend[2] - sideZ * 0.4];
    const bendRight = [bend[0] + sideX * 0.4, bend[1], bend[2] + sideZ * 0.4];

    positions.push(...rootLeft, ...rootRight, ...bendLeft);
    positions.push(...bendLeft, ...rootRight, ...bendRight);
    positions.push(...bendLeft, ...bendRight, ...tip);
    heights.push(0, 0, 0.6, 0.6, 0, 0.6, 0.6, 0.6, 1);
  }

  const tuft = new BufferGeometry();

  tuft.setAttribute("position", new Float32BufferAttribute(positions, 3));
  tuft.setAttribute("reach", new Float32BufferAttribute(heights, 1));

  return tuft;
}

function createBladeMaterial(meadow: Node<"vec3">): MeshLambertNodeMaterial {
  const reach = attribute<"float">("reach", "float");

  return createFlatPaint({
    // The root has the color of the ground, so the tuft grows out of it with no visible seam.
    colorNode: mix(meadow, meadow.mul(vec3(1.2, 1.18, 1.05)), reach),
    positionNode: positionLocal.add(windPush(reach.mul(reach).mul(0.07), positionLocal)),
  });
}

/** The tufts take the color of the ground where they grow. Somebody may be playing meanwhile. */
export async function createGrass(
  meadow: Node<"vec3">,
  { middle, grows }: GrassPlan,
): Promise<Group> {
  const rows = await doInPieces(
    scatterByRow({
      squareMeters: SQUARE_METERS,
      key: 1,
      within: disc(middle.x, middle.z, MAP_RADIUS + GRASS_BEHIND_THE_TREES_METERS),
      accept: grows,
    }),
  );

  return createSpread(
    { geometry: createTuft(), material: createBladeMaterial(meadow), castShadow: false },
    rows.flat(),
    ({ x, z, turn, size }) => placeMatrix({ x, z, turn, scale: 0.7 + size * 0.75 }),
  );
}
