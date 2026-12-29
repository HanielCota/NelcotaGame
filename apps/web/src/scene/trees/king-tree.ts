import { KING_TREE } from "@nelcota/game";
import { Group, Matrix4, Quaternion, Vector3 } from "three";

import kingUrl from "../../../assets/models/trees/king.glb";
import { createProp } from "../props/prop";
import type { CrownPainter } from "./crown";

const BUNCHES = 78;
const GOLDEN_ANGLE = Math.PI * (3 - Math.sqrt(5)); // spreads points evenly over the crown
const CROWN = { height: 9.2, radiusX: 9.8, radiusY: 4, radiusZ: 5.8, back: -3.4 };
const LEAF_SIZE = 2.1;
const FRUIT_CHANCE = 0.55;
const UP = new Vector3(0, 1, 0);

/** The cut ends of the branches of the model, in meters from its feet. Each one hides under leaves. */
const BRANCH_ENDS = [
  { x: -6.8, y: 7.8, z: -1.6 },
  { x: -5.9, y: 8.9, z: -2.6 },
  { x: -5.5, y: 6.5, z: 2.6 },
  { x: -4.2, y: 6.1, z: 2.6 },
  { x: -4.4, y: 10.7, z: -2.3 },
  { x: 4, y: 8.7, z: 2.8 },
  { x: 5.5, y: 9.5, z: 2.6 },
  { x: 6.6, y: 8.9, z: 3.5 },
  { x: 6.1, y: 10.7, z: -1.4 },
  { x: 5, y: 11.1, z: -2.3 },
];

/** Bunches of leaves over a wide dome. It stays behind the face of the tree, which looks at the stone circle. */
function crownPlaces(): Matrix4[] {
  const ends = BRANCH_ENDS.map(({ x, y, z }) =>
    new Matrix4().setPosition(KING_TREE.x + x, y, KING_TREE.z + z),
  );
  const dome = Array.from({ length: BUNCHES }, (_, index) => {
    const height = 1 - ((index + 0.5) / BUNCHES) * 1.05;
    const around = Math.sqrt(1 - Math.min(height * height, 1));
    const outward = new Vector3(
      Math.cos(index * GOLDEN_ANGLE) * around,
      height,
      Math.sin(index * GOLDEN_ANGLE) * around,
    );
    const place = new Vector3(
      KING_TREE.x + outward.x * CROWN.radiusX,
      CROWN.height + outward.y * CROWN.radiusY,
      KING_TREE.z + CROWN.back + outward.z * CROWN.radiusZ,
    );
    const lean = new Quaternion().setFromUnitVectors(UP, outward.lerp(UP, 0.55).normalize());

    return new Matrix4().compose(place, lean, new Vector3(1, 1, 1));
  });

  return [...dome, ...ends];
}

/** The ancient tree that sleeps behind the stone circle. */
export async function createKingTree(paintCrown: CrownPainter): Promise<Group> {
  const tree = await createProp(kingUrl, [KING_TREE]);
  const leaves = crownPlaces();

  tree.add(
    ...paintCrown({
      leaves,
      fruitTips: leaves.filter((_, index) => index > BUNCHES * 0.35),
      fruitChance: FRUIT_CHANCE,
      size: LEAF_SIZE,
    }),
  );

  return tree;
}
