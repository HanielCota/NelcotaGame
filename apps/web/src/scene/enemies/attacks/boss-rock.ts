import { floorHeightAt, type GroundPoint, type Rock } from "@nelcota/game";
import { Group, Matrix4 } from "three";

import rocksUrl from "../../../../assets/models/stones/rocks.glb";
import { createInstances } from "../../drawing/instances";
import { loadModel } from "../../drawing/model";
import { createOutlines } from "../../drawing/paint/outline";
import { createToonPaint } from "../../drawing/paint/toon";

/** The same rock of the quarry, as wide as the body that it stops and taller than who hides behind it. */
const SCALE = 1.25;
const TALL = 1.7;

const HERE = [new Matrix4()];

/** A rock of the match, or one that still falls. */
export interface ShownRock extends GroundPoint {
  /** In meters, above where it stays. */
  readonly height: number;
}

export interface BossRock {
  object: Group;
  show: (rock: ShownRock) => void;
}

export function layRock({ x, z }: Rock): ShownRock {
  return { x, z, height: 0 };
}

/** What the stone boss brings down from the sky. */
export async function loadRockMaker(): Promise<() => BossRock> {
  const { geometry, map } = await loadModel(rocksUrl);
  const material = createToonPaint({ map });

  return () => {
    const object = new Group();

    object.add(createOutlines(geometry, HERE), createInstances({ geometry, material }, HERE));
    object.scale.set(SCALE, TALL, SCALE);

    return {
      object,
      show({ x, z, height }) {
        object.position.set(x, floorHeightAt({ x, z }) + height, z);
        object.rotation.y = x * 3 + z; // no two of them lie in the same way
      },
    };
  };
}
