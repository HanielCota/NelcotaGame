import { type AnimationClip, type Object3D, Quaternion, Vector3 } from "three";

/** Slower than this, a joint counts as already in place, in radians or meters. */
const SMALLEST = 0.0005;

/** A joint never throws the old movement farther than this, in radians per second. */
const FASTEST = 14;

const NOWHERE = new Vector3();

/** What is left of the old pose. It leaves like a spring that never swings back. */
class Leftover {
  private readonly distance = new Vector3();
  private readonly speed = new Vector3();

  /** The second place is where the joint was one picture before, to keep its movement going. */
  start(distance: Vector3, before: Vector3, seconds: number): void {
    this.distance.copy(distance);
    this.speed.subVectors(distance, before).divideScalar(Math.max(seconds, 0.001));
    this.speed.clampLength(0, FASTEST);
  }

  fade(perSecond: number, seconds: number): Vector3 {
    const push = this.speed.addScaledVector(this.distance, perSecond);
    const left = Math.exp(-perSecond * seconds);

    this.distance.addScaledVector(push, seconds).multiplyScalar(left);
    this.speed.multiplyScalar(left).addScaledVector(this.distance, -perSecond);

    if (this.distance.length() < SMALLEST) {
      this.distance.copy(NOWHERE);
      this.speed.copy(NOWHERE);
    }

    return this.distance;
  }
}

/** The turn as a direction with a length, which a spring can bring to zero. */
function writeTurn(turn: Quaternion, into: Vector3): Vector3 {
  const isLong = turn.w < 0; // the same turn, by the shortest way
  const w = Math.min(Math.abs(turn.w), 1);
  const sine = Math.sqrt(1 - w * w);
  const angle = 2 * Math.acos(w);

  // Almost no turn has no direction, and its length is about twice its sine.
  into.set(turn.x, turn.y, turn.z).multiplyScalar(sine < 0.001 ? 2 : angle / sine);

  return isLong ? into.negate() : into;
}

const axis = new Vector3();
const offset = new Quaternion();
const undo = new Quaternion();
const now = new Vector3();
const before = new Vector3();

function readTurn(turn: Vector3): Quaternion {
  const angle = turn.length();

  return angle === 0
    ? offset.identity()
    : offset.setFromAxisAngle(axis.copy(turn).divideScalar(angle), angle);
}

class Joint {
  readonly bone: Object3D;
  /** What the animation asked for, without what is left of the old pose. */
  private readonly asked = new Quaternion();
  private readonly askedPlace = new Vector3();
  private readonly shown = new Quaternion();
  private readonly shownBefore = new Quaternion();
  private readonly shownPlace = new Vector3();
  private readonly shownPlaceBefore = new Vector3();
  private readonly turn = new Leftover();
  private readonly shift = new Leftover();

  constructor(bone: Object3D) {
    this.bone = bone;
    this.keep();
    this.shown.copy(bone.quaternion);
    this.shownBefore.copy(bone.quaternion);
    this.shownPlace.copy(bone.position);
    this.shownPlaceBefore.copy(bone.position);
  }

  /** The animation writes only what changed, so it must find what it left. */
  giveBack(): void {
    this.bone.quaternion.copy(this.asked);
    this.bone.position.copy(this.askedPlace);
  }

  keep(): void {
    this.asked.copy(this.bone.quaternion);
    this.askedPlace.copy(this.bone.position);
  }

  start(seconds: number): void {
    undo.copy(this.asked).invert();
    writeTurn(offset.copy(this.shown).multiply(undo), now);
    writeTurn(offset.copy(this.shownBefore).multiply(undo), before);
    this.turn.start(now, before, seconds);
    this.shift.start(
      now.subVectors(this.shownPlace, this.askedPlace),
      before.subVectors(this.shownPlaceBefore, this.askedPlace),
      seconds,
    );
  }

  settle(perSecond: number, seconds: number): void {
    this.bone.quaternion.premultiply(readTurn(this.turn.fade(perSecond, seconds)));
    this.bone.position.add(this.shift.fade(perSecond, seconds));
    this.shownBefore.copy(this.shown);
    this.shown.copy(this.bone.quaternion);
    this.shownPlaceBefore.copy(this.shownPlace);
    this.shownPlace.copy(this.bone.position);
  }
}

/**
 * Joins two animations without a jump and without mixing them. The new one starts at once, and each
 * joint keeps the movement that it had and lets it go. A cross-fade would delay a strike instead.
 */
export class Settle {
  private readonly joints: Joint[] = [];
  private lastSeconds = 1 / 60;

  constructor(body: Object3D, clips: readonly AnimationClip[]) {
    const moved = new Set(
      clips.flatMap(({ tracks }) => tracks.map(({ name }) => name.split(".")[0])),
    );

    body.traverse((part) => {
      if (moved.has(part.name)) {
        this.joints.push(new Joint(part));
      }
    });
  }

  /** Runs the animation. With a change of movement, what is shown now becomes the start of it. */
  animate(play: () => void, isChange: boolean): void {
    for (const joint of this.joints) {
      joint.giveBack();
    }

    play();

    for (const joint of this.joints) {
      joint.keep();

      if (isChange) {
        joint.start(this.lastSeconds);
      }
    }
  }

  settle(perSecond: number, seconds: number): void {
    if (seconds <= 0) {
      return;
    }

    this.lastSeconds = seconds;

    for (const joint of this.joints) {
      joint.settle(perSecond, seconds);
    }
  }
}
