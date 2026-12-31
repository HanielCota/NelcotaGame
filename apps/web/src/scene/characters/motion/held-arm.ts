import {
  type AnimationClip,
  MathUtils,
  type Object3D,
  Quaternion,
  QuaternionKeyframeTrack,
} from "three";

const CHANGE_PER_SECOND = 22;

interface HeldBone {
  readonly node: Object3D;
  readonly turn: Quaternion;
}

function readBone(body: Object3D, clip: AnimationClip, bone: string): HeldBone {
  const node = body.getObjectByName(bone);
  const track = clip.tracks.find(({ name }) => name === `${bone}.quaternion`);

  if (node === undefined || !(track instanceof QuaternionKeyframeTrack)) {
    throw new Error(`The animation "${clip.name}" does not say how to hold the "${bone}".`);
  }

  return { node, turn: new Quaternion().fromArray(track.values) };
}

/** An arm that keeps the first pose of an animation, while the rest of the body does something else. */
export class HeldArm {
  private readonly bones: readonly HeldBone[];
  private amount = 0;

  constructor(body: Object3D, clip: AnimationClip, bones: readonly string[]) {
    this.bones = bones.map((bone) => readBone(body, clip, bone));
  }

  /** After the animation of the whole body. */
  update(isHeld: boolean, seconds: number): void {
    this.amount = MathUtils.damp(this.amount, isHeld ? 1 : 0, CHANGE_PER_SECOND, seconds);

    if (this.amount < 0.001) {
      return;
    }

    for (const { node, turn } of this.bones) {
      node.quaternion.slerp(turn, this.amount);
    }
  }
}
