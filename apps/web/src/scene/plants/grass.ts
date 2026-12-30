import { disc, MAP_RADIUS, scatter, type Spot } from "@nelcota/game";
import { BufferGeometry, Float32BufferAttribute, type Group } from "three";
import { attribute, mix, positionLocal, vec3 } from "three/tsl";
import type { MeshLambertNodeMaterial, Node } from "three/webgpu";

import { createSpread, placeMatrix } from "../drawing/instances";
import { windPush } from "../drawing/motion/wind";
import { createFlatPaint } from "../drawing/paint/toon";

const SQUARE_METERS = 0.4;
const BLADES = 6;
const BLADE_WIDTH_METERS = 0.055;

const GRASS_BEHIND_THE_TREES_METERS = 6;

function growsGrass({ terrain, built, paved, chance }: Spot): boolean {
  if (paved || terrain.path < 0.12 || built < -0.4 || terrain.water < 0.5 || terrain.gold > 0.45) {
    return false;
  }

  // More on the edges of the paths and of the river, less in the open.
  const besideEdge = Math.min(terrain.path, terrain.water) < 0.7;

  return chance < (besideEdge ? 0.95 : 0.6);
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

/** The tufts take the color of the ground where they grow. */
export function createGrass(meadow: Node<"vec3">): Group {
  return createSpread(
    { geometry: createTuft(), material: createBladeMaterial(meadow), castShadow: false },
    scatter({
      squareMeters: SQUARE_METERS,
      key: 1,
      within: disc(0, 0, MAP_RADIUS + GRASS_BEHIND_THE_TREES_METERS),
      accept: growsGrass,
    }),
    ({ x, z, turn, size }) => placeMatrix({ x, z, turn, scale: 0.7 + size * 0.75 }),
  );
}
