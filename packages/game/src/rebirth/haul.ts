import { wrapTurn } from "../geometry/blend";
import { type GroundPoint, headingTo } from "../geometry/shapes";
import { moveBody } from "../movement/body";
import type { Player } from "../players/player";
import { canRise, isFallen } from "../players/vitals/health";
import { STEP_SECONDS, stepsIn } from "../time";
import { bedAt, type Care, isBesideHearth } from "./hearth";

/** The turn of the two cats and the bird, from when they appear beside who fell. */
export const HAUL = {
  /** They got there, and hold the body. */
  dragsAt: 0.6,
  /** The body is beside the campfire. */
  laysAt: 3,
  /** They are back where they play, and may go for somebody else. */
  seconds: 4,
  metersPerSecond: 2.1,
} as const;

/** Everybody on the ground, from who fell first. The body has already stopped falling. */
export function findFallen<Body extends Pick<Player, "action">>(
  players: ReadonlyMap<string, Body>,
): [id: string, body: Body][] {
  const stepsOf = ({ action }: Body): number => (action.kind === "fallen" ? action.steps : 0);

  return [...players]
    .filter(([, player]) => canRise(player))
    .toSorted(([, one], [, other]) => stepsOf(other) - stepsOf(one));
}

/** Who the cats have already laid beside the campfire, where a friend may help them. */
export function findLying<Body extends GroundPoint & Pick<Player, "action">>(
  players: ReadonlyMap<string, Body>,
  hearth: GroundPoint,
  haul: Care | null,
): [id: string, body: Body][] {
  const taken = haul !== null && haul.steps < stepsIn(HAUL.laysAt) ? haul.who : null;

  return findFallen(players).filter(([id, body]) => id !== taken && isBesideHearth(hearth, body));
}

/** Drags the body along the ground, a little closer to the village. */
function dragBody(body: Player, hearth: GroundPoint): Player {
  const heading = headingTo(body, hearth);
  const meters = HAUL.metersPerSecond * STEP_SECONDS;
  const way = { x: Math.sin(heading) * meters, z: Math.cos(heading) * meters };

  return { ...body, ...moveBody(body, way), heading };
}

/** Lays it beside the campfire, away from the others, with neither the head nor the feet in the fire. */
function layBody(
  id: string,
  body: Player,
  hearth: GroundPoint,
  players: ReadonlyMap<string, Player>,
): Player {
  const others = [...players].filter(([other]) => other !== id).map(([, player]) => player);
  const bed = bedAt(hearth, others);

  return { ...body, ...bed, heading: wrapTurn(headingTo(bed, hearth) + Math.PI / 2) };
}

/**
 * The two cats and the bird, who take who fell to the campfire. There is only one of each, so they
 * carry one person at a time and the others wait for them.
 */
export class Haulers {
  now: Care | null = null;

  constructor(private readonly hearth: GroundPoint) {}

  /** One step of their work. It moves the body that they carry. */
  step(players: Map<string, Player>): void {
    this.now = this.follow(players) ?? this.choose(players);

    const body = this.now === null ? undefined : players.get(this.now.who);

    if (this.now === null || body === undefined) {
      return;
    }

    const { who, steps } = this.now;

    if (steps === stepsIn(HAUL.laysAt)) {
      players.set(who, layBody(who, body, this.hearth, players));

      return;
    }

    if (steps > stepsIn(HAUL.dragsAt) && steps < stepsIn(HAUL.laysAt)) {
      players.set(who, dragBody(body, this.hearth));
    }
  }

  /** The same one, a step later. Null after the end, or when that person left the match or stood up. */
  private follow(players: ReadonlyMap<string, Player>): Care | null {
    const body = this.now === null ? undefined : players.get(this.now.who);

    if (this.now === null || body === undefined) {
      return null;
    }

    const steps = this.now.steps + 1;

    // The end of the story raises everybody. After the bed there is no body in their hands anymore.
    if (steps <= stepsIn(HAUL.laysAt) && !isFallen(body)) {
      return null;
    }

    return steps < stepsIn(HAUL.seconds) ? { ...this.now, steps } : null;
  }

  private choose(players: ReadonlyMap<string, Player>): Care | null {
    const next = findFallen(players).find(([, body]) => !isBesideHearth(this.hearth, body));

    return next === undefined ? null : { who: next[0], steps: 0 };
  }
}
