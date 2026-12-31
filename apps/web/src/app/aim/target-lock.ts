import { floorHeightAt, type GroundPoint, metersBetween } from "@nelcota/game";
import { Vector3 } from "three";

import type { MouseSpot } from "../../input/mouse";
import { type Body, findBodyAt, type Picture } from "../../scene/view/aim";
import type { GameCamera } from "../../scene/view/camera";
import type { ShownPlayer } from "../match/shown-match";

/** Nobody farther than this from who plays can be chosen. */
const CHOOSE_METERS = 18;

/** The lock ends this far. It is more than the other, or who is at the edge would come and go. */
const LEAVE_METERS = 22;

/**
 * With somebody already chosen, a press this far from the feet of everybody lets go. Without it, the
 * press always chooses somebody, because it is hard to press on who runs.
 */
const SLACK_METERS = 2.5;

/** From the feet to the middle of a body. */
const MIDDLE_METERS = 0.8;

/** Reused by everybody that is looked for. */
const middle = new Vector3();

/** Where the person looks for somebody to lock the aim on. */
interface Search {
  /** Null when no mouse points, as with who plays only with the keys. */
  readonly spot: MouseSpot | null;
  readonly picture: Picture;
  readonly camera: GameCamera;
  /** The height of the ground where who plays stands. */
  readonly feet: number;
  /** If the aim is on somebody now. */
  readonly isLocked: boolean;
}

/** Who points with a mouse never chooses somebody that they cannot see. */
function isInPicture({ lens }: GameCamera, body: Body): boolean {
  middle.set(body.x, floorHeightAt(body) + MIDDLE_METERS, body.z).project(lens);

  return Math.abs(middle.x) <= 1 && Math.abs(middle.y) <= 1;
}

function findClosest(place: GroundPoint, bodies: readonly Body[]): Body | null {
  let closest: Body | null = null;

  for (const body of bodies) {
    if (closest === null || metersBetween(place, body) < metersBetween(place, closest)) {
      closest = body;
    }
  }

  return closest;
}

/** Who is under the mouse, or closest to it. Without a mouse, who is closest to who plays. */
export function findLockable(
  { spot, picture, camera, feet, isLocked }: Search,
  player: GroundPoint,
  foes: readonly Body[],
): Body | null {
  const near = foes.filter((foe) => metersBetween(player, foe) <= CHOOSE_METERS);

  if (spot === null) {
    return findClosest(player, near);
  }

  const under = findBodyAt(camera.lens, spot, near, picture);

  if (under !== null) {
    return under;
  }

  const right = ((spot.x - picture.left) / Math.max(picture.width, 1)) * 2 - 1;
  const up = 1 - ((spot.y - picture.top) / Math.max(picture.height, 1)) * 2;
  const ground = camera.groundAt(right, up, feet);

  if (ground === null) {
    return null;
  }

  const closest = findClosest(
    ground,
    near.filter((foe) => isInPicture(camera, foe)),
  );
  const isLettingGo = isLocked && closest !== null && metersBetween(ground, closest) > SLACK_METERS;

  return isLettingGo ? null : closest;
}

/** The only foe that somebody fights, until they let go of it. */
export interface TargetLock {
  /** Forgets who was locked, because the foes of the next match have the same names. */
  start: () => void;
  /** Locks on who was found. The same one again, or nobody, lets go. */
  toggle: (found: Body | null) => void;
  /**
   * Who is locked now. The lock ends by itself when the foe dies or stays far behind, and when who
   * plays falls.
   */
  follow: <Any extends Body>(
    player: Pick<ShownPlayer, "x" | "z" | "action">,
    foes: readonly Any[],
  ) => Any | null;
}

export function createTargetLock(): TargetLock {
  let held: string | null = null;

  return {
    start() {
      held = null;
    },
    toggle(found) {
      held = found === null || found.id === held ? null : found.id;
    },
    follow(player, foes) {
      const foe = player.action.kind === "fallen" ? undefined : foes.find(({ id }) => id === held);
      const locked = foe !== undefined && metersBetween(player, foe) <= LEAVE_METERS ? foe : null;

      held = locked?.id ?? null;

      return locked;
    },
  };
}
