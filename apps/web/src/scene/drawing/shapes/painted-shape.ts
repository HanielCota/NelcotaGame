import { BufferGeometry, type Color, Float32BufferAttribute, type Vector3 } from "three";

type Edge = readonly [Vector3, Vector3];

/** Builds a shape one painted triangle at a time. */
export class PaintedShape {
  private readonly positions: number[] = [];
  private readonly colors: number[] = [];
  private readonly normals: number[] = [];

  /** Without a normal, the shape gets one from the side to which each triangle looks. */
  addTriangle(corners: readonly Vector3[], color: Color, normal?: Vector3): void {
    for (const corner of corners) {
      this.positions.push(corner.x, corner.y, corner.z);
      this.colors.push(color.r, color.g, color.b);

      if (normal !== undefined) {
        this.normals.push(normal.x, normal.y, normal.z);
      }
    }
  }

  /** Two triangles from one edge, near, to the other edge, far. */
  addQuad(near: Edge, far: Edge, color: Color, normal?: Vector3): void {
    this.addTriangle([near[0], far[0], near[1]], color, normal);
    this.addTriangle([near[1], far[0], far[1]], color, normal);
  }

  build(): BufferGeometry {
    const shape = new BufferGeometry();

    shape.setAttribute("position", new Float32BufferAttribute(this.positions, 3));
    shape.setAttribute("color", new Float32BufferAttribute(this.colors, 3));

    if (this.normals.length === this.positions.length) {
      shape.setAttribute("normal", new Float32BufferAttribute(this.normals, 3));

      return shape;
    }

    shape.computeVertexNormals();

    return shape;
  }
}
