import { type GroundPoint, metersBetween } from "@nelcota/game";

import type { MouseSpot } from "../../input/mouse";
import { type Body, findBodyAt, type Picture } from "../../scene/view/aim";
import type { GameCamera } from "../../scene/view/camera";
import type { ShownPlayer } from "../match/shown-match";

/** Nobody farther than this from who plays can be chosen. */
const CHOOSE_METERS = 18;

/** The lock ends this far. It is more than the other, or who is at the edge would come and go. */
const LEAVE_METERS = 22;

/** From the pointer to the feet of who is chosen, because it is hard to press on who runs. */
const SLACK_METERS = 2.5;

/** Where the person looks for somebody to lock the aim on. */
interface Search {
  /** Null when no mouse points, as with who plays only with the keys. */
  readonly spot: MouseSpot | null;
  readonly picture: Picture;
  readonly camera: GameCamera;
  /** The height of the ground where who plays stands. */
  readonly feet: number;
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

/** Who is under the mouse, or almost. Without a mouse, who is closest to who plays. */
export function findLockable(
  { spot, picture, camera, feet }: Search,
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

  return ground === null
    ? null
    : findClosest(
        ground,
        near.filter((foe) => metersBetween(ground, foe) <= SLACK_METERS),
      );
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
