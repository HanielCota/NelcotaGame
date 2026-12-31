import { type Object3D, Quaternion, Vector3 } from "three";

/** Stronger than the real one, because something this small swings fast. */
const GRAVITY = 26;
const SLOWS_PER_SECOND = 2.6;

/** A longer picture would throw it around. */
const LONGEST_STEP = 1 / 60;
const MOST_STEPS = 4;

/** Who holds it was put in another place, and did not go there. */
const JUMP_METERS = 2;

const DOWN = new Vector3(0, -1, 0);

/** Something small that hangs from a chain, with a weight of its own. It moves in the world. */
export class Pendulum {
  private readonly node: Object3D;
  private readonly meters: number;
  private readonly rest: Quaternion;
  /** Where it hangs to when nothing moves, seen from inside it. */
  private readonly hangs: Vector3;
  private readonly tip = new Vector3();
  private readonly speed = new Vector3();
  private readonly hook = new Vector3();
  private readonly along = new Vector3();
  private readonly holder = new Quaternion();
  private readonly turn = new Quaternion();
  private isHung = false;

  /** The node has to hang straight down now, as in the file it came from. */
  constructor(node: Object3D, meters: number) {
    this.node = node;
    this.meters = meters;
    this.rest = node.quaternion.clone();
    node.updateWorldMatrix(true, false);
    this.hangs = DOWN.clone().applyQuaternion(node.getWorldQuaternion(this.turn).invert());
  }

  /** After everything that holds it. The wind is in meters per second, each second. */
  swing(wind: Vector3, seconds: number): void {
    this.node.updateWorldMatrix(true, false);
    this.node.getWorldPosition(this.hook);

    if (!this.isHung || this.tip.distanceTo(this.hook) > JUMP_METERS) {
      this.isHung = true;
      this.tip.copy(this.hook).addScaledVector(DOWN, this.meters);
      this.speed.set(0, 0, 0);
    }

    const steps = Math.min(Math.ceil(seconds / LONGEST_STEP), MOST_STEPS);

    for (let step = 0; step < steps; step += 1) {
      this.fall(wind, Math.min(seconds / steps, LONGEST_STEP));
    }

    this.point();
  }

  /** It falls freely, and the chain brings it back to its length. */
  private fall(wind: Vector3, seconds: number): void {
    this.speed
      .addScaledVector(DOWN, GRAVITY * seconds)
      .addScaledVector(wind, seconds)
      .multiplyScalar(Math.exp(-SLOWS_PER_SECOND * seconds));
    this.along
      .copy(this.tip)
      .addScaledVector(this.speed, seconds)
      .sub(this.hook)
      .setLength(this.meters)
      .add(this.hook);
    this.speed.subVectors(this.along, this.tip).divideScalar(seconds);
    this.tip.copy(this.along);
  }

  private point(): void {
    const { node, turn, along, holder } = this;

    node.parent?.getWorldQuaternion(holder);
    turn.copy(holder).multiply(this.rest);

    const hanging = this.hook.copy(this.hangs).applyQuaternion(turn);

    node.getWorldPosition(along).negate().add(this.tip).normalize();
    node.quaternion.setFromUnitVectors(hanging, along).multiply(turn).premultiply(holder.invert());
  }
}
