import {
  type BufferGeometry,
  DynamicDrawUsage,
  InstancedMesh,
  type Material,
  MeshBasicMaterial,
  Object3D,
  type Quaternion,
} from "three";

import { DRAW_ORDER } from "../drawing/draw-order";

/** Everybody that the camera may see at once. */
export const MOST_MARKED = 26;

/** Copies of one shape over the enemies, placed again in every picture. */
export class Marks {
  readonly object: InstancedMesh;
  private readonly each = new Object3D();
  private used = 0;

  constructor(shape: BufferGeometry, look: string | Material, count: number) {
    const paint = typeof look === "string" ? new MeshBasicMaterial({ color: look }) : look;

    this.object = new InstancedMesh(shape, paint, count);
    this.object.instanceMatrix.setUsage(DynamicDrawUsage);
    this.object.frustumCulled = false; // they go wherever the enemies go
    this.object.renderOrder = DRAW_ORDER.mark;
  }

  start(): void {
    this.used = 0;
  }

  put([x, y, z]: readonly [number, number, number], size: number, turn: Quaternion): void {
    if (this.used >= this.object.instanceMatrix.count) {
      return;
    }

    this.each.position.set(x, y, z);
    this.each.quaternion.copy(turn);
    this.each.scale.setScalar(Math.max(size, 0.001));
    this.each.updateMatrix();
    this.object.setMatrixAt(this.used, this.each.matrix);
    this.used += 1;
  }

  end(): void {
    // The places of nobody are not sent to the graphics card.
    this.object.visible = this.used > 0;
    this.object.count = this.used;
    this.object.instanceMatrix.needsUpdate = this.used > 0;
  }
}
