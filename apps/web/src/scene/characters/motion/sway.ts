import { type HeroKind, TOTAL_ECLIPSE, turnBetween } from "@nelcota/game";
import { Euler, MathUtils, type Object3D, Quaternion, Vector3 } from "three";

import { moveSpring, type Spring } from "../../drawing/motion/spring";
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

/** Loose hair down to the end of the skirt, which is heavier, and the back of a skirt. */
const LONG_HAIR_AND_SKIRT: readonly Hanging[] = [
  { bones: ["hairLeft", "hairLeftMiddle", "hairLeftTip"], lift: 0.06, throw: 0.035, hold: 0.3 },
  { bones: ["hairRight", "hairRightMiddle", "hairRightTip"], lift: 0.06, throw: 0.035, hold: 0.3 },
  { bones: ["coatTail", "coatTip"], lift: 0.05, throw: 0.03, hold: 0.55 },
];

/** Three tails of a long coat: it opens in the wind, and closes slowly. */
const LONG_COAT: readonly Hanging[] = [
  { bones: ["coatTail", "coatTip"], lift: 0.075, throw: 0.045, hold: 0.45 },
  { bones: ["coatLeft", "coatLeftTip"], lift: 0.042, throw: 0.045, hold: 0.55 },
  { bones: ["coatRight", "coatRightTip"], lift: 0.042, throw: 0.045, hold: 0.55 },
];

/** Loose black hair down to the belt, and a short cape on one shoulder. */
const LONG_HAIR_AND_CAPE: readonly Hanging[] = [
  { bones: ["hair", "hairMiddle", "hairTip"], lift: 0.06, throw: 0.035, hold: 0.3 },
  { bones: ["cape", "capeMiddle", "capeTip"], lift: 0.07, throw: 0.045, hold: 0.45 },
];

/** Short hair that only trembles, and the end of a sash over one leg. */
const SHORT_HAIR_AND_SASH: readonly Hanging[] = [
  { bones: ["hair"], lift: 0.018, throw: 0.014, hold: 0.92 },
  { bones: ["sash", "sashMiddle", "sashTip"], lift: 0.03, throw: 0.03, hold: 0.85 },
];

const HANGING: Record<HeroKind, readonly Hanging[]> = {
  swordswoman: TAILS_AND_COAT,
  iceArcher: TAILS_AND_COAT,
  vampireMaid: LONG_HAIR_AND_SKIRT,
  eclipseMage: LONG_HAIR_AND_SKIRT,
  bonfireMage: LONG_HAIR_AND_SKIRT,
  gravityMage: LONG_COAT,
  leafSwordsman: LONG_HAIR_AND_CAPE,
  stormRunner: SHORT_HAIR_AND_SASH,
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

/** How fast it goes from hanging to stuck, when a roll starts or ends. */
const HOLD_CHANGE_PER_SECOND = 14;

const UP = new Vector3(0, 1, 0);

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

/** The beam blows as strong as a run this fast, in meters per second. */
const BEAM_WIND = 13;

/** The wind on the body, which comes from running or from the light that leaves its hand. */
function windOn({ speed, action, actionSeconds }: Pose): number {
  const { firesAt, implodesAt } = TOTAL_ECLIPSE;
  const isBeamOut =
    action.kind === "totalEclipse" && actionSeconds >= firesAt && actionSeconds < implodesAt;

  return isBeamOut ? BEAM_WIND : speed;
}

function findLink(body: Object3D, bone: string, index: number): Link {
  const node = body.getObjectByName(bone);

  if (node === undefined) {
    throw new Error(`The model of the character has no "${bone}" bone.`);
  }

  return {
    node,
    rest: node.quaternion.clone(),
    pull: PULL * SOFTER ** index,
    lifted: { at: 0, speed: 0 },
    thrown: { at: 0, speed: 0 },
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
  update(pose: Pose, seconds: number): void {
    if (seconds <= 0) {
      return;
    }

    const turned = turnBetween(this.heading, this.body.rotation.y);
    const isRolling = pose.action.kind === "dodge";
    const wind = windOn(pose);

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
      this.moveSprings(tail, wind, turning, seconds);
      this.hang(tail);
    }
  }

  /** The body moves the first link, and each link moves the next one a little later. */
  private moveSprings(tail: Tail, wind: number, turning: number, seconds: number): void {
    let lift = Math.min(wind * tail.lift, HIGHEST_LIFT) + this.breezeAt(0, wind);
    let sideways = MathUtils.clamp(turning * tail.throw, -FARTHEST_THROW, FARTHEST_THROW);

    moveSpring(tail.root.lifted, lift, { pull: tail.root.pull, brake: BRAKE_SHARE }, seconds);
    moveSpring(tail.root.thrown, sideways, { pull: tail.root.pull, brake: BRAKE_SHARE }, seconds);
    lift = tail.root.lifted.at;
    sideways = tail.root.thrown.at;

    tail.links.forEach(({ lifted, thrown, pull }, index) => {
      moveSpring(
        lifted,
        lift * TIP_LIFT + this.breezeAt(index + 1, wind),
        { pull, brake: BRAKE_SHARE },
        seconds,
      );
      moveSpring(thrown, sideways * TIP_THROW, { pull, brake: BRAKE_SHARE }, seconds);
      lifted.at = MathUtils.clamp(lifted.at, lift - SHARPEST_BEND, lift + SHARPEST_BEND);
      thrown.at = MathUtils.clamp(thrown.at, sideways - SHARPEST_BEND, sideways + SHARPEST_BEND);
      lift = lifted.at;
      sideways = thrown.at;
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
    this.swing.setFromEuler(this.angles.set(root.lifted.at, 0, root.thrown.at));
    root.node.quaternion
      .copy(this.holderTurn.invert())
      .multiply(this.sideTurn)
      .multiply(this.swing)
      .multiply(this.held);

    // Each link only adds what it bends more than the one above, seen from inside that one.
    for (const link of links) {
      this.bend.copy(this.swing).invert();
      this.swing.setFromEuler(this.angles.set(link.lifted.at, 0, link.thrown.at));
      link.node.quaternion
        .copy(this.held)
        .invert()
        .multiply(this.bend.multiply(this.swing))
        .multiply(this.held)
        .multiply(link.rest);
    }
  }
}
