import type { GroundPoint, Placement } from "@nelcota/game";
import {
  type BufferGeometry,
  Color,
  Group,
  InstancedMesh,
  type Material,
  Matrix4,
  type Object3D,
  Quaternion,
  Vector3,
} from "three";

/** What is only in this layer appears in the shadows and nowhere else. */
export const SHADOW_ONLY_LAYER = 1;

/** What only makes the place pretty. Who wants a lighter game does not look at this layer. */
export const DECORATION_LAYER = 2;

/** Nobody misses it in the fight, so the person may turn it off. */
export function asDecoration<Part extends Object3D>(part: Part): Part {
  part.traverse(({ layers }) => {
    layers.set(DECORATION_LAYER);
  });

  return part;
}

const CHUNK_METERS = 15;
const UP = new Vector3(0, 1, 0);

export interface Shape {
  geometry: BufferGeometry;
  material: Material;
  castShadow?: boolean;
  /** Each copy takes the next color of the list, so many tones are still a single drawing. */
  tones?: readonly string[];
}

function paintCopies(instances: InstancedMesh, tones: readonly string[]): void {
  const colors = tones.map((tone) => new Color(tone));

  for (let index = 0; index < instances.count; index += 1) {
    const color = colors[index % colors.length];

    if (color !== undefined) {
      instances.setColorAt(index, color);
    }
  }
}

/** Draws many copies of the same shape at once. */
export function createInstances(shape: Shape, matrices: Matrix4[]): InstancedMesh {
  const instances = new InstancedMesh(shape.geometry, shape.material, matrices.length);

  matrices.forEach((matrix, index) => {
    instances.setMatrixAt(index, matrix);
  });
  instances.castShadow = shape.castShadow ?? true;
  instances.receiveShadow = true;
  paintCopies(instances, shape.tones ?? []);

  return instances;
}

/**
 * A simple shape that makes the shadow of a detailed one. Only the camera of the sun sees it, and
 * most of the triangles of a frame would be the shadows of leaves without this.
 */
export function createShadowOnly(shape: Shape, matrices: Matrix4[]): InstancedMesh {
  const shadows = createInstances(shape, matrices);

  shadows.layers.set(SHADOW_ONLY_LAYER);

  return shadows;
}

export function placeMatrix({ x, y = 0, z, turn = 0, scale = 1 }: Placement): Matrix4 {
  return new Matrix4().compose(
    new Vector3(x, y, z),
    new Quaternion().setFromAxisAngle(UP, turn),
    new Vector3(scale, scale, scale),
  );
}

/** Splits what is spread over the map into squares, so the camera draws only the ones it sees. */
export function byChunk<T extends GroundPoint>(items: T[]): T[][] {
  const chunks = Map.groupBy(
    items,
    ({ x, z }) => `${Math.floor(x / CHUNK_METERS)},${Math.floor(z / CHUNK_METERS)}`,
  );

  return [...chunks.values()];
}

export function createSpread<T extends GroundPoint>(
  shape: Shape,
  items: T[],
  toMatrix: (item: T) => Matrix4,
): Group {
  const spread = new Group();

  for (const chunk of byChunk(items)) {
    spread.add(createInstances(shape, chunk.map(toMatrix)));
  }

  return spread;
}
