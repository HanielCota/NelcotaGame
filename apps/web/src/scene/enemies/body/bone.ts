import { Bone, type Object3D } from "three";

function isBone(part: Object3D | undefined): part is Bone {
  return part instanceof Bone;
}

export function findBone(body: Object3D, name: string): Bone | null {
  const bone = body.getObjectByName(name);

  return isBone(bone) ? bone : null;
}

export function requireBone(body: Object3D, name: string): Bone {
  const bone = findBone(body, name);

  if (bone === null) {
    throw new Error(`The model of an enemy has no "${name}" bone.`);
  }

  return bone;
}
