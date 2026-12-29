import { groundHeightAt } from "@nelcota/game";
import { BufferAttribute, BufferGeometry, Group, Mesh, Vector3 } from "three";
import { MeshLambertNodeMaterial, type Node } from "three/webgpu";

import { DRAW_ORDER } from "../drawing/draw-order";
import { type GroundTile, TILE_METERS } from "./tiles";

const STEPS_ON_THE_BANK = 50;
const SLOPE_STEP_METERS = 0.1;

function slopeAt(x: number, z: number): Vector3 {
  const towardsX =
    groundHeightAt(x - SLOPE_STEP_METERS, z) - groundHeightAt(x + SLOPE_STEP_METERS, z);
  const towardsZ =
    groundHeightAt(x, z - SLOPE_STEP_METERS) - groundHeightAt(x, z + SLOPE_STEP_METERS);

  return new Vector3(towardsX, SLOPE_STEP_METERS * 2, towardsZ).normalize();
}

/** Only the tiles that touch the water need detail. The others are flat. */
function createTile({ x: startX, z: startZ, isWet }: GroundTile): BufferGeometry {
  const steps = isWet ? STEPS_ON_THE_BANK : 1;
  const positions: number[] = [];
  const normals: number[] = [];
  const corners: number[] = [];

  for (let row = 0; row <= steps; row += 1) {
    for (let column = 0; column <= steps; column += 1) {
      const x = startX + (column / steps) * TILE_METERS;
      const z = startZ + (row / steps) * TILE_METERS;

      positions.push(x, groundHeightAt(x, z), z);
      normals.push(...slopeAt(x, z).toArray());
    }
  }

  for (let row = 0; row < steps; row += 1) {
    for (let column = 0; column < steps; column += 1) {
      const corner = row * (steps + 1) + column;
      const below = corner + steps + 1;

      corners.push(corner, below, corner + 1, corner + 1, below, below + 1);
    }
  }

  const tile = new BufferGeometry();

  tile.setAttribute("position", new BufferAttribute(new Float32Array(positions), 3));
  tile.setAttribute("normal", new BufferAttribute(new Float32Array(normals), 3));
  tile.setIndex(corners);

  return tile;
}

/** The ground of the whole map, in tiles, so the camera draws only the ones it sees. */
export function createGround(tiles: GroundTile[], color: Node<"vec3">): Group {
  const ground = new Group();
  const earth = new MeshLambertNodeMaterial({ colorNode: color });

  for (const place of tiles) {
    const tile = new Mesh(createTile(place), earth);

    tile.receiveShadow = true;
    tile.renderOrder = DRAW_ORDER.ground;
    ground.add(tile);
  }

  return ground;
}
