import { floorHeightAt, type GroundPoint, type Rock } from "@nelcota/game";
import { Group, IcosahedronGeometry, MathUtils, Matrix4, Vector3 } from "three";

import { createInstances } from "../../drawing/instances";
import { createOutlines } from "../../drawing/paint/outline";
import { createToonPaint } from "../../drawing/paint/toon";

const STONE = "#8f8578";

/** Taller than a person, so everybody sees that it covers them. */
const TALL = 1.35;

/** How much of it is under the ground, compared with its radius. */
const SUNKEN = 0.75;

const HERE = [new Matrix4()];

/** A rock of the match, or one that still falls. */
export interface ShownRock extends GroundPoint {
  readonly radius: number;
  /** In meters, above where it stays. */
  readonly height: number;
}

export interface BossRock {
  object: Group;
  show: (rock: ShownRock) => void;
}

export function layRock({ x, z, radius }: Rock): ShownRock {
  return { x, z, radius, height: 0 };
}

function createStone(): IcosahedronGeometry {
  const stone = new IcosahedronGeometry(1, 1);
  const corners = stone.getAttribute("position");
  const corner = new Vector3();

  for (let index = 0; index < corners.count; index += 1) {
    corner.fromBufferAttribute(corners, index);

    // The same corner belongs to many triangles, so its place decides how much it moves.
    const place = Math.round((corner.x * 7 + corner.y * 13 + corner.z * 29) * 100);

    corner.multiplyScalar(0.9 + MathUtils.seededRandom(place + 4000) * 0.2);
    corners.setXYZ(index, corner.x, corner.y * TALL + SUNKEN, corner.z);
  }

  stone.computeVertexNormals();

  return stone;
}

/** What the stone boss brings down from the sky, as wide as the body that it stops. */
export function createRockMaker(): () => BossRock {
  const geometry = createStone();
  const material = createToonPaint({ color: STONE });

  return () => {
    const object = new Group();

    object.add(createOutlines(geometry, HERE), createInstances({ geometry, material }, HERE));

    return {
      object,
      show({ x, z, radius, height }) {
        object.position.set(x, floorHeightAt({ x, z }) + height, z);
        object.rotation.y = x * 3 + z; // no two of them lie in the same way
        object.scale.setScalar(radius);
      },
    };
  };
}
