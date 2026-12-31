import { type BufferGeometry, Matrix4, type Object3D, SkinnedMesh, Vector3 } from "three";
import {
  atomicAdd,
  atomicLoad,
  atomicMin,
  atomicStore,
  attributeArray,
  Fn,
  If,
  instanceIndex,
  int,
  Loop,
  storage,
  uint,
  uniformArray,
  vec4,
} from "three/tsl";
import { StorageInstancedBufferAttribute, type WebGPURenderer } from "three/webgpu";

import { FACING_CAMERA, TO_CAMERA } from "../view/camera";

/** The body, as the camera sees it, is cut in squares of this size. In meters. */
export const PIECE_METERS = 0.085;
export const MOST_PIECES = 700;

/** A tile wider than the entire posed mage. Wrap the world grid without moving its origin. */
const SIDE = 128;
const CELLS = SIDE * SIDE;
// Rank a vertex by counting whole blocks, then only the preceding vertices of its block.
const BLOCK = 192;
const TO_PICTURE = FACING_CAMERA.clone().invert();

function readShape(geometry: BufferGeometry) {
  const position = geometry.getAttribute("position");
  const index = geometry.getAttribute("skinIndex");
  const weight = geometry.getAttribute("skinWeight");
  const count = position.count;
  const points = attributeArray(count, "vec4");
  const bones = attributeArray(count, "uvec4");
  const weights = attributeArray(count, "vec4");

  for (let i = 0; i < count; i += 1) {
    points.value.setXYZW(i, position.getX(i), position.getY(i), position.getZ(i), 1);
    bones.value.setXYZW(i, index.getX(i), index.getY(i), index.getZ(i), index.getW(i));
    weights.value.setXYZW(i, weight.getX(i), weight.getY(i), weight.getZ(i), weight.getW(i));
  }

  return { count, points, bones, weights };
}

type Shape = ReturnType<typeof readShape>;
const shapes = new WeakMap<BufferGeometry, Shape>();

function shapeOf(geometry: BufferGeometry): Shape {
  const known = shapes.get(geometry);
  if (known !== undefined) {
    return known;
  }

  const shape = readShape(geometry);
  shapes.set(geometry, shape);

  return shape;
}

function poseVertex(
  { points, bones, weights }: Shape,
  transforms: ReturnType<typeof uniformArray<"mat4">>,
) {
  const id = instanceIndex;
  const vertex = points.element(id);
  const joints = bones.element(id);
  const shares = weights.element(id);

  return transforms
    .element(joints.x)
    .mul(vertex)
    .mul(shares.x)
    .add(transforms.element(joints.y).mul(vertex).mul(shares.y))
    .add(transforms.element(joints.z).mul(vertex).mul(shares.z))
    .add(transforms.element(joints.w).mul(vertex).mul(shares.w))
    .toVar();
}

/** Keep the lowest vertex index in each cell, then number the particles in mesh order.
 * The order matters because the particle colors and motion depend on the instance index.
 */
function createPasses(shape: Shape, pose: Matrix4[], places: StorageInstancedBufferAttribute) {
  const { count } = shape;
  const transforms = uniformArray<"mat4">(pose, "mat4");
  const world = attributeArray(count, "vec4");
  const first = attributeArray(CELLS, "uint").toAtomic();
  const blocks = Math.ceil(count / BLOCK);
  const totals = attributeArray(blocks, "uint").toAtomic();
  const start = storage(places, "vec4");
  const id = instanceIndex;

  const clear = Fn(() => {
    If(id.lessThan(uint(CELLS)), () => {
      atomicStore(first.element(id), uint(count));
    });
    If(id.lessThan(uint(blocks)), () => {
      atomicStore(totals.element(id), uint(0));
    });
    If(id.lessThan(uint(MOST_PIECES)), () => {
      start.element(id).assign(vec4(0));
    });
  })().compute(Math.max(CELLS, blocks));

  const project = Fn(() => {
    const point = poseVertex(shape, transforms);
    const up = point.y.mul(TO_CAMERA.z).sub(point.z.mul(TO_CAMERA.y));
    const x = int(point.x.div(PIECE_METERS).add(0.5).floor()).bitAnd(SIDE - 1);
    const y = int(up.div(PIECE_METERS).add(0.5).floor()).bitAnd(SIDE - 1);
    world.element(id).assign(vec4(point.xyz, 0));
    atomicMin(first.element(y.mul(SIDE).add(x)), id);
  })().compute(count);

  const mark = Fn(() => {
    const vertex = atomicLoad(first.element(id));
    If(vertex.lessThan(uint(count)), () => {
      world.element(vertex).w.assign(1);
      atomicAdd(totals.element(vertex.div(uint(BLOCK))), uint(1));
    });
  })().compute(CELLS);

  const pack = Fn(() => {
    const vertex = atomicLoad(first.element(id));
    If(vertex.lessThan(uint(count)), () => {
      const block = vertex.div(uint(BLOCK));
      const rank = uint(0).toVar();
      Loop({ start: 0, end: block, type: "uint" }, ({ i }) => {
        rank.addAssign(atomicLoad(totals.element(i)));
      });
      Loop({ start: block.mul(uint(BLOCK)), end: vertex, type: "uint" }, ({ i }) => {
        rank.addAssign(uint(world.element(i).w));
      });
      If(rank.lessThan(uint(MOST_PIECES)), () => {
        start.element(rank).assign(world.element(vertex));
      });
    });
  })().compute(CELLS);

  return [clear, project, mark, pack];
}

/** WebGL has no storage atomics. Use the same frozen pose, even after device loss. */
function fillOnCPU(shape: Shape, pose: Matrix4[], places: StorageInstancedBufferAttribute): void {
  const { points, bones, weights, count } = shape;
  const taken = new Set<number>();
  const point = new Vector3();
  const corner = new Vector3();
  const seen = new Vector3();

  places.array.fill(0);
  for (let i = 0; i < count && taken.size < MOST_PIECES; i += 1) {
    point.set(0, 0, 0);
    for (let j = 0; j < 4; j += 1) {
      const weight = weights.value.getComponent(i, j);
      const matrix = pose[bones.value.getComponent(i, j)];
      if (weight !== 0 && matrix !== undefined) {
        corner.fromBufferAttribute(points.value, i).applyMatrix4(matrix);
        point.addScaledVector(corner, weight);
      }
    }

    seen.copy(point).applyQuaternion(TO_PICTURE);
    const column = Math.round(seen.x / PIECE_METERS) & (SIDE - 1);
    const row = Math.round(seen.y / PIECE_METERS) & (SIDE - 1);
    const cell = row * SIDE + column;
    if (!taken.has(cell)) {
      places.setXYZW(taken.size, point.x, point.y, point.z, 1);
      taken.add(cell);
    }
  }

  places.needsUpdate = true;
}

function isSkin(object: Object3D | undefined): object is SkinnedMesh {
  return object instanceof SkinnedMesh;
}

/** The model has one skin. Its outline and hidden silhouette are copies under that skin. */
export function createShadowShape(body: Object3D) {
  const skin = body.getObjectByProperty("isSkinnedMesh", true);
  if (!isSkin(skin)) {
    throw new Error("The mage has no skin.");
  }

  const shape = shapeOf(skin.geometry);
  const pose = skin.skeleton.bones.map(() => new Matrix4());
  const places = new StorageInstancedBufferAttribute(MOST_PIECES, 4);
  let passes: ReturnType<typeof createPasses> | undefined;
  let drawnBy: WeakRef<WebGPURenderer> | undefined;
  let needsCPU = false;

  return {
    places,
    capture(this: void) {
      body.updateWorldMatrix(true, false);
      body.updateMatrixWorld(true);
      const { bones, boneInverses } = skin.skeleton;
      for (const [index, matrix] of pose.entries()) {
        const bone = bones[index];
        const inverse = boneInverses[index];
        if (bone !== undefined && inverse !== undefined) {
          matrix.multiplyMatrices(bone.matrixWorld, inverse).multiply(skin.bindMatrix);
        }
      }

      needsCPU = true;
      drawnBy = undefined;
    },
    // Compile the compute passes with the scene. A new device needs its own copy.
    draw(this: void, renderer: WebGPURenderer | null) {
      if (renderer === null) {
        if (needsCPU) {
          fillOnCPU(shape, pose, places);
          needsCPU = false;
        }

        return;
      }

      if (drawnBy?.deref() === renderer) {
        return;
      }

      drawnBy = new WeakRef(renderer);
      passes ??= createPasses(shape, pose, places);
      renderer.compute(passes)?.catch((error: unknown) => {
        console.error(error);
        fillOnCPU(shape, pose, places);
      });
    },
  };
}
