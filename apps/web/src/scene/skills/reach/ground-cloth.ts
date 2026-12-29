import { floorHeightAt } from "@nelcota/game";
import { BufferAttribute, BufferGeometry, DynamicDrawUsage } from "three";

/** Over the grass and the slabs, in meters. */
const CLOTH_HEIGHT = 0.16;

/** One point of the cloth. */
export interface ClothPoint {
  /** Where it is on the ground. */
  x: number;
  z: number;
  /** The two numbers that the paint reads in the attribute `place`. */
  first: number;
  second: number;
}

/** A net of points that lies over the hills, the bridge and the planks, wherever it is put. */
export interface GroundCloth {
  shape: BufferGeometry;
  /** Asks for the place of each point, whose two shares go from 0 to 1 along the two sides. */
  lay: (put: (point: ClothPoint, along: number, across: number) => void) => void;
}

function joinCells(columns: number, rows: number): number[] {
  return Array.from({ length: columns * rows }, (_, cell) => {
    const first = Math.floor(cell / rows) * (rows + 1) + (cell % rows);
    const next = first + rows + 1;

    return [first, first + 1, next, next, first + 1, next + 1];
  }).flat();
}

export function createGroundCloth(columns: number, rows: number): GroundCloth {
  const count = (columns + 1) * (rows + 1);
  const position = new BufferAttribute(new Float32Array(count * 3), 3).setUsage(DynamicDrawUsage);
  const place = new BufferAttribute(new Float32Array(count * 2), 2).setUsage(DynamicDrawUsage);
  const shape = new BufferGeometry()
    .setAttribute("position", position)
    .setAttribute("place", place)
    .setIndex(joinCells(columns, rows));
  const point: ClothPoint = { x: 0, z: 0, first: 0, second: 0 };

  return {
    shape,
    lay(put) {
      for (let index = 0; index < count; index += 1) {
        put(point, Math.floor(index / (rows + 1)) / columns, (index % (rows + 1)) / rows);
        position.setXYZ(index, point.x, floorHeightAt(point) + CLOTH_HEIGHT, point.z);
        place.setXY(index, point.first, point.second);
      }

      position.needsUpdate = true;
      place.needsUpdate = true;
    },
  };
}
