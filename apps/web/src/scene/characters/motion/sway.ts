import { type HeroKind, turnBetween } from "@nelcota/game";
import { Euler, MathUtils, type Object3D, Quaternion, Vector3 } from "three";

import type { Pose } from "../pose";

/** How a piece of cloth or hair hangs from the body. The angles are in radians. */
interface Hanging {
  /** From the one that the body holds to the one at the tip. */
  bones: [string, ...string[]];
  /** How far the wind of running lifts it, for each meter per second. */
  lift: number;
  /** How far a turn of the body throws it, for each radian per second. */
  throw: number;
  /** From 0, always hanging down, to 1, stuck to the bone that holds it. */
  hold: number;
}

/** Two tails of hair and a coat. */
const TAILS_AND_COAT: readonly Hanging[] = [
  { bones: ["hairLeft", "hairLeftMiddle", "hairLeftTip"], lift: 0.09, throw: 0.05, hold: 0.35 },
  { bones: ["hairRight", "hairRightMiddle", "hairRightTip"], lift: 0.09, throw: 0.05, hold: 0.35 },
  { bones: ["coatTail", "coatTip"], lift: 0.06, throw: 0.03, hold: 0.5 },
];

const HANGING: Record<HeroKind, readonly Hanging[]> = {
  swordswoman: TAILS_AND_COAT,
  iceArcher: TAILS_AND_COAT,
  hunter: [{ bones: ["scarf", "scarfMiddle", "scarfTip"], lift: 0.13, throw: 0.06, hold: 0.3 }],
};

/** Each link is softer than the one that holds it, so a movement runs down the hair as a wave. */
const PULL = 90; // of the spring that brings the first link to its place
const SOFTER = 0.62;
const BRAKE_SHARE = 0.56; // of what would stop it without swinging
const HIGHEST_LIFT = 0.7;
const FARTHEST_THROW = 0.5;

/** How much farther than its holder a link goes, because the tip weighs less. */
const TIP_LIFT = 1.22;
const TIP_THROW = 1.3;

/** A link never bends more than this from the one that holds it. */
const SHARPEST_BEND = 0.6;
const LONGEST_STEP = 1 / 60; // a spring explodes in longer steps

/** How fast it goes from hanging to stuck, when a roll starts or ends. */
const HOLD_CHANGE_PER_SECOND = 14;

const UP = new Vector3(0, 1, 0);

interface Spring {
  angle: number;
  speed: number;
}

function moveSpring(spring: Spring, goal: number, pull: number, seconds: number): void {
  const steps = Math.ceil(seconds / LONGEST_STEP);
  const brake = 2 * Math.sqrt(pull) * BRAKE_SHARE;

  for (let step = 0; step < steps; step += 1) {
    const part = seconds / steps;

    spring.speed += ((goal - spring.angle) * pull - spring.speed * brake) * part;
    spring.angle += spring.speed * part;
  }
}

interface Link {
  node: Object3D;
  rest: Quaternion;
  pull: number;
  lifted: Spring;
  thrown: Spring;
}

interface Tail extends Hanging {
  /** The one that the body holds. */
  root: Link;
  /** The others, down to the tip. */
  links: Link[];
  holder: Object3D;
  /** Undoes the turn that the holder has when the body stands straight. */
  straighten: Quaternion;
  /** To which side the holder looked in the last picture, from the body. */
  side: number;
  stuck: number;
}

const IDENTITY = new Quaternion();

function findLink(body: Object3D, bone: string, index: number): Link {
  const node = body.getObjectByName(bone);

  if (node === undefined) {
    throw new Error(`The model of the character has no "${bone}" bone.`);
  }

  return {
    node,
    rest: node.quaternion.clone(),
    pull: PULL * SOFTER ** index,
    lifted: { angle: 0, speed: 0 },
    thrown: { angle: 0, speed: 0 },
  };
}

/** Moves the hair and the coat, which arrive a little after the body and swing when it stops. */
export class Sway {
  private readonly body: Object3D;
  private readonly tails: Tail[];
  private heading: number;
  private seconds = 0;
  private readonly bodyTurn = new Quaternion();
  private readonly holderTurn = new Quaternion();
  private readonly sideTurn = new Quaternion();
  private readonly swing = new Quaternion();
  private readonly bend = new Quaternion();
  private readonly held = new Quaternion();
  private readonly ahead = new Vector3();
  private readonly angles = new Euler();

  constructor(body: Object3D, hero: HeroKind) {
    this.body = body;
    this.heading = body.rotation.y;
    body.updateWorldMatrix(true, true);
    body.getWorldQuaternion(this.bodyTurn).invert();
    this.tails = HANGING[hero].map((hanging) => {
      const [first, ...others] = hanging.bones;
      const root = findLink(body, first, 0);
      const holder = root.node.parent;

      if (holder === null) {
        throw new Error(`Nothing holds the "${first}" bone.`);
      }

      return {
        ...hanging,
        root,
        links: others.map((bone, index) => findLink(body, bone, index + 1)),
        holder,
        straighten: holder.getWorldQuaternion(new Quaternion()).premultiply(this.bodyTurn).invert(),
        side: 0,
        stuck: hanging.hold,
      };
    });
  }

  /** After the animation of the body, because the hair starts where the head is now. */
  update({ speed, action }: Pose, seconds: number): void {
    if (seconds <= 0) {
      return;
    }

    const turned = turnBetween(this.heading, this.body.rotation.y);
    const isRolling = action.kind === "dodge";

    this.heading = this.body.rotation.y;
    this.seconds += seconds;
    this.body.updateWorldMatrix(true, true);
    this.body.getWorldQuaternion(this.bodyTurn).invert();

    for (const tail of this.tails) {
      tail.holder.getWorldQuaternion(this.holderTurn).premultiply(this.bodyTurn);

      // Upside down there is no side to look at, and everything goes around with the body.
      const side = isRolling ? 0 : this.sideOf(tail);
      const turning = (turned + turnBetween(tail.side, side)) / seconds;

      tail.side = side;
      tail.stuck = MathUtils.damp(
        tail.stuck,
        isRolling ? 1 : tail.hold,
        HOLD_CHANGE_PER_SECOND,
        seconds,
      );
      this.moveSprings(tail, speed, turning, seconds);
      this.hang(tail);
    }
  }

  /** The body moves the first link, and each link moves the next one a little later. */
  private moveSprings(tail: Tail, speed: number, turning: number, seconds: number): void {
    let lift = Math.min(speed * tail.lift, HIGHEST_LIFT) + this.breezeAt(0, speed);
    let sideways = MathUtils.clamp(turning * tail.throw, -FARTHEST_THROW, FARTHEST_THROW);

    moveSpring(tail.root.lifted, lift, tail.root.pull, seconds);
    moveSpring(tail.root.thrown, sideways, tail.root.pull, seconds);
    lift = tail.root.lifted.angle;
    sideways = tail.root.thrown.angle;

    tail.links.forEach(({ lifted, thrown, pull }, index) => {
      moveSpring(lifted, lift * TIP_LIFT + this.breezeAt(index + 1, speed), pull, seconds);
      moveSpring(thrown, sideways * TIP_THROW, pull, seconds);
      lifted.angle = MathUtils.clamp(lifted.angle, lift - SHARPEST_BEND, lift + SHARPEST_BEND);
      thrown.angle = MathUtils.clamp(
        thrown.angle,
        sideways - SHARPEST_BEND,
        sideways + SHARPEST_BEND,
      );
      lift = lifted.angle;
      sideways = thrown.angle;
    });
  }

  /** Nothing is still outside, not even the hair of who stands. The breeze goes down the hair. */
  private breezeAt(link: number, speed: number): number {
    const slow = Math.sin(this.seconds * 1.7 - link * 0.9) * 0.03;
    const fast = Math.sin(this.seconds * 9 - link * 1.1) * Math.min(speed, 8) * 0.008;

    return (slow + fast) * (1 + link * 0.6);
  }

  /** In a strike the head and the hips turn alone, and the hair goes around with them. */
  private sideOf({ straighten }: Tail): number {
    this.held.copy(this.holderTurn).multiply(straighten);
    this.ahead.set(0, 0, 1).applyQuaternion(this.held);

    return Math.atan2(this.ahead.x, this.ahead.z);
  }

  private hang({ root, links, side, stuck }: Tail): void {
    this.sideTurn.setFromAxisAngle(UP, side);
    this.held.copy(this.sideTurn).invert().multiply(this.holderTurn).multiply(root.rest);
    this.held.slerp(IDENTITY, 1 - stuck);
    this.swing.setFromEuler(this.angles.set(root.lifted.angle, 0, root.thrown.angle));
    root.node.quaternion
      .copy(this.holderTurn.invert())
      .multiply(this.sideTurn)
      .multiply(this.swing)
      .multiply(this.held);

    // Each link only adds what it bends more than the one above, seen from inside that one.
    for (const link of links) {
      this.bend.copy(this.swing).invert();
      this.swing.setFromEuler(this.angles.set(link.lifted.angle, 0, link.thrown.angle));
      link.node.quaternion
        .copy(this.held)
        .invert()
        .multiply(this.bend.multiply(this.swing))
        .multiply(this.held)
        .multiply(link.rest);
    }
  }
}
