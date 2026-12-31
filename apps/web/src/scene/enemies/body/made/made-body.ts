import {
  Bone,
  type BufferGeometry,
  Float32BufferAttribute,
  Group,
  MeshStandardMaterial,
  Skeleton,
  SkinnedMesh,
  Uint16BufferAttribute,
} from "three";

import { joinShapes } from "../../../drawing/shapes/join";
import type { Point } from "../../../drawing/shapes/limb";

/** The bones that the poses of a boss move, from the one that carries all the others. */
const PARENTS = {
  body: null,
  chest: "body",
  head: "chest",
  armLeft: "chest",
  foreLeft: "armLeft",
  armRight: "chest",
  foreRight: "armRight",
  legLeft: "body",
  shinLeft: "legLeft",
  legRight: "body",
  shinRight: "legRight",
  cape: "chest",
} as const;

export type BoneName = keyof typeof PARENTS;

const BONE_NAMES = Object.keys(PARENTS).filter((name): name is BoneName => name in PARENTS);

/** A piece of a body, with its colors, where it is when the boss stands still. */
export interface BodyPart {
  readonly bone: BoneName;
  readonly shape: BufferGeometry;
}

export interface BodyPlan {
  /** Where each bone turns, from the feet. The body looks at +z, and is 1.5 meters tall. */
  readonly joints: Readonly<Partial<Record<BoneName, Point>>>;
  readonly parts: readonly BodyPart[];
}

/** Every corner follows a single bone, so the pieces turn whole, as the ones of a toy. */
function followBone(shape: BufferGeometry, bone: number): BufferGeometry {
  const { count } = shape.getAttribute("position");

  shape.setAttribute(
    "skinIndex",
    new Uint16BufferAttribute(Array.from({ length: count }, () => [bone, 0, 0, 0]).flat(), 4),
  );
  shape.setAttribute(
    "skinWeight",
    new Float32BufferAttribute(Array.from({ length: count }, () => [1, 0, 0, 0]).flat(), 4),
  );

  return shape;
}

function growBones(joints: BodyPlan["joints"]): Map<BoneName, Bone> {
  const bones = new Map<BoneName, Bone>();

  for (const name of BONE_NAMES) {
    const joint = joints[name];
    const parent: BoneName | null = PARENTS[name];

    if (joint === undefined) {
      continue;
    }

    const bone = new Bone();
    const [x, y, z] = joint;
    const [fromX, fromY, fromZ] = parent === null ? [0, 0, 0] : (joints[parent] ?? [0, 0, 0]);

    bone.name = name;
    bone.position.set(x - fromX, y - fromY, z - fromZ);
    bones.set(name, bone);

    if (parent !== null) {
      bones.get(parent)?.add(bone);
    }
  }

  return bones;
}

/** Joins the pieces in a body that bends, as the ones that come from a file. */
export function buildBody({ joints, parts }: BodyPlan): Group {
  const bones = growBones(joints);
  const names = [...bones.keys()];
  const root = bones.get("body");

  if (root === undefined) {
    throw new Error("A body needs a bone that carries all the others.");
  }

  const skin = new SkinnedMesh(
    joinShapes(parts.map(({ bone, shape }) => followBone(shape, names.indexOf(bone)))),
    new MeshStandardMaterial({ vertexColors: true }),
  );
  const model = new Group();

  skin.name = "skin";
  model.add(root, skin);
  model.updateMatrixWorld(true);
  skin.bind(new Skeleton([...bones.values()]));

  return model;
}
