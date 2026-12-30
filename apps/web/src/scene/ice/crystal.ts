import { BufferAttribute, BufferGeometry, MathUtils, Matrix4, Vector3 } from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

/** A piece of ice with flat faces, a wide shoulder and a point. In meters and radians. */
export interface Crystal {
  radius: number;
  height: number;
  /** Where it comes out of the ground, around the middle. */
  angle?: number;
  away?: number;
  up?: number;
  /** Away from the middle. */
  lean?: number;
  sides?: number;
  /** From 0 to 1: how wide the foot is, and where the shoulder is. */
  foot?: number;
  shoulder?: number;
  /** Seconds after the first one, for ice that spreads. */
  born?: number;
}

interface Ring {
  middle: Vector3;
  corners: Vector3[];
}

const UPRIGHT = new Matrix4();

/** No two crystals are the same, and each one is always the same. */
function chanceOf(seed: number): number {
  return MathUtils.seededRandom(seed);
}

function ringOf(sides: number, seed: number, height: number, radius: number): Ring {
  const turn = chanceOf(seed) * Math.PI;

  return {
    middle: new Vector3(0, height, 0),
    corners: Array.from({ length: sides }, (_, side) => {
      const angle = turn + (side / sides) * Math.PI * 2;
      const uneven = 0.86 + chanceOf(seed + side + 1) * 0.28;

      return new Vector3(
        Math.sin(angle) * radius * uneven,
        height,
        Math.cos(angle) * radius * uneven,
      );
    }),
  };
}

/** Collects the triangles of one crystal, with what its paint has to know about each corner. */
class Faces {
  private readonly places: number[] = [];
  private readonly ways: number[] = [];
  private readonly bevels: number[] = [];

  /** `bevel` has how far each corner is from the two edges of its face, and how high it is. */
  corner(place: Vector3, middle: Vector3, bevel: readonly [number, number, number]): void {
    const way = place.clone().sub(middle).normalize();

    this.places.push(...place.toArray());
    this.ways.push(...way.toArray());
    this.bevels.push(...bevel);
  }

  build(root: Vector3, born: number): BufferGeometry {
    const corners = this.places.length / 3;
    const roots = Array.from({ length: corners }, () => [...root.toArray(), born]).flat();
    const list = (values: number[], size: number): BufferAttribute =>
      new BufferAttribute(new Float32Array(values), size);
    const shape = new BufferGeometry()
      .setAttribute("position", list(this.places, 3))
      .setAttribute("way", list(this.ways, 3))
      .setAttribute("bevel", list(this.bevels, 3))
      .setAttribute("root", list(roots, 4));

    shape.computeVertexNormals(); // no corner is shared, so each face is flat

    return shape;
  }
}

const COMMON = {
  angle: 0,
  away: 0,
  up: 0,
  lean: 0,
  sides: 6,
  foot: 0.72,
  shoulder: 0.62,
  born: 0,
} as const satisfies Partial<Crystal>;

function createCrystal(look: Crystal, seed: number, turn: Matrix4): BufferGeometry {
  const crystal = { ...COMMON, ...look };
  const { radius, height, foot, shoulder } = crystal;
  const place = new Matrix4()
    .makeRotationY(crystal.angle)
    .multiply(new Matrix4().makeTranslation(0, crystal.up, crystal.away))
    .multiply(new Matrix4().makeRotationX(crystal.lean))
    .premultiply(turn);
  const low = ringOf(crystal.sides, seed, 0, radius * foot);
  const high = ringOf(crystal.sides, seed, height * shoulder, radius);
  const tip = new Vector3((chanceOf(seed + 20) - 0.5) * radius * 0.9, height, 0);
  const tipRoot = new Vector3(0, height * 0.94, 0);
  const faces = new Faces();

  for (const point of [low.middle, high.middle, tip, tipRoot, ...low.corners, ...high.corners]) {
    point.applyMatrix4(place);
  }

  for (const [side, lowLeft] of low.corners.entries()) {
    const next = (side + 1) % low.corners.length;
    const lowRight = low.corners[next] ?? lowLeft;
    const highLeft = high.corners[side] ?? lowLeft;
    const highRight = high.corners[next] ?? lowLeft;

    faces.corner(lowLeft, low.middle, [0, 1, 0]);
    faces.corner(lowRight, low.middle, [1, 0, 0]);
    faces.corner(highRight, high.middle, [1, 0, shoulder]);
    faces.corner(lowLeft, low.middle, [0, 1, 0]);
    faces.corner(highRight, high.middle, [1, 0, shoulder]);
    faces.corner(highLeft, high.middle, [0, 1, shoulder]);
    faces.corner(highLeft, high.middle, [0, 1, shoulder]);
    faces.corner(highRight, high.middle, [1, 0, shoulder]);
    faces.corner(tip, tipRoot, [0, 0, 1]);
  }

  return faces.build(low.middle, crystal.born);
}

/** Many crystals in a single drawing. `turn` moves them all, such as to lay them down. */
export function createCrystals(crystals: readonly Crystal[], turn = UPRIGHT): BufferGeometry {
  return mergeGeometries(
    crystals.map((crystal, index) => createCrystal(crystal, (index + 1) * 40, turn)),
  );
}

/** From 0 to 1, always the same for the same crystal and key. */
export function crystalChance(index: number, key: number): number {
  return chanceOf(index * 97 + key * 13 + 5);
}
