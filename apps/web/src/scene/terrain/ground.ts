import { groundHeightAt } from "@nelcota/game";
import { BufferAttribute, BufferGeometry, Group, Mesh, Vector3 } from "three";
import { MeshLambertNodeMaterial, type Node } from "three/webgpu";

import { DRAW_ORDER } from "../drawing/draw-order";
import { type GroundTile, TILE_METERS } from "./tiles";

const STEPS_ON_THE_BANK = 50;
const SLOPE_STEP_METERS = 0.1;

function slopeAt(x: number, z: number, slope: Vector3): Vector3 {
  const towardsX =
    groundHeightAt(x - SLOPE_STEP_METERS, z) - groundHeightAt(x + SLOPE_STEP_METERS, z);
  const towardsZ =
    groundHeightAt(x, z - SLOPE_STEP_METERS) - groundHeightAt(x, z + SLOPE_STEP_METERS);

  return slope.set(towardsX, SLOPE_STEP_METERS * 2, towardsZ).normalize();
}

/** The vertices are different for every tile, but the triangles only depend on its detail. */
function triangles(steps: number): BufferAttribute {
  const corners: number[] = [];

  for (let row = 0; row < steps; row += 1) {
    for (let column = 0; column < steps; column += 1) {
      const corner = row * (steps + 1) + column;
      const below = corner + steps + 1;

      corners.push(corner, below, corner + 1, corner + 1, below, below + 1);
    }
  }

  return new BufferAttribute(new Uint16Array(corners), 1);
}

const FLAT = triangles(1);
const BANK = triangles(STEPS_ON_THE_BANK);

/** Only the banks need detail. The others are flat. */
function createTile({ x: startX, z: startZ, isLevel }: GroundTile): BufferGeometry {
  const steps = isLevel ? 1 : STEPS_ON_THE_BANK;
  const positions = new Float32Array((steps + 1) ** 2 * 3);
  const normals = new Float32Array(positions.length);
  const slope = new Vector3();

  for (let row = 0; row <= steps; row += 1) {
    for (let column = 0; column <= steps; column += 1) {
      const x = startX + (column / steps) * TILE_METERS;
      const z = startZ + (row / steps) * TILE_METERS;
      const index = (row * (steps + 1) + column) * 3;

      positions[index] = x;
      positions[index + 1] = groundHeightAt(x, z);
      positions[index + 2] = z;
      slopeAt(x, z, slope).toArray(normals, index);
    }
  }

  const tile = new BufferGeometry();

  tile.setAttribute("position", new BufferAttribute(positions, 3));
  tile.setAttribute("normal", new BufferAttribute(normals, 3));
  tile.setIndex(isLevel ? FLAT : BANK);

  return tile;
}

/** The paint of all the ground of a land, and the light that comes out of it, if any. */
export function createEarth(color: Node<"vec3">, glow?: Node<"vec3">): MeshLambertNodeMaterial {
  return new MeshLambertNodeMaterial({ colorNode: color, emissiveNode: glow ?? null });
}

/** The ground in tiles, so the camera draws only the ones it sees. */
export function createGround(tiles: GroundTile[], earth: MeshLambertNodeMaterial): Group {
  const ground = new Group();

  for (const place of tiles) {
    const tile = new Mesh(createTile(place), earth);

    tile.receiveShadow = true;
    tile.renderOrder = DRAW_ORDER.ground;
    ground.add(tile);
  }

  return ground;
}
