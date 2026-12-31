import {
  type BufferGeometry,
  DynamicDrawUsage,
  InstancedMesh,
  type Material,
  Object3D,
} from "three";

/** Copies of one shape, each one where its thing of the match is now. Many of them are one drawing. */
export class Copies {
  readonly object: InstancedMesh;
  private readonly each = new Object3D();

  /** More things than this are not drawn. */
  constructor(shape: BufferGeometry, paint: Material, most: number) {
    this.object = new InstancedMesh(shape, paint, most);
    this.object.instanceMatrix.setUsage(DynamicDrawUsage);
    this.object.frustumCulled = false; // each one goes wherever it wants
    this.each.rotation.order = "YXZ";
  }

  /** Every copy starts where the last one was, so `place` says everything about it. */
  show<Item>(
    items: readonly Item[],
    place: (each: Object3D, item: Item, index: number) => void,
  ): void {
    const count = Math.min(items.length, this.object.instanceMatrix.count);

    for (const [index, item] of items.slice(0, count).entries()) {
      place(this.each, item, index);
      this.each.updateMatrix();
      this.object.setMatrixAt(index, this.each.matrix);
    }

    // The places of nobody are not sent to the graphics card.
    this.object.visible = count > 0;
    this.object.count = count;
    this.object.instanceMatrix.needsUpdate = count > 0;
  }
}
