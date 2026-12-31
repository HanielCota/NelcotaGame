import {
  approach,
  type Flight,
  flightOf,
  HURL,
  placeInFlight,
  type Player,
  STEPS_PER_SECOND,
} from "@nelcota/game";

import { ME, type ShownMatch } from "./shown-match";

/** The world comes from the server a little late, so it also sees the end of a throw later. */
const MOST_LATE_SECONDS = 0.4;

/** How fast the place of the server and the one of the page become the same again. */
const SETTLE_PER_SECOND = 14;
const SETTLED_METERS = 0.01;

type Seen = Pick<ShownMatch, "player" | "enemies" | "grasps">;
type Perch = Pick<NonNullable<Player["carried"]>, "x" | "z" | "height">;

/** Who the person of this page moves, or null for a thing of the ground. */
interface Held {
  readonly foe: string | null;
  readonly place: Perch;
}

interface Throw {
  readonly foe: string | null;
  readonly flight: Flight;
  /** Since it left the hand. Less than 0 before that. */
  seconds: number;
}

function gapBetween(one: Perch, other: Perch): Perch {
  return { x: one.x - other.x, z: one.z - other.z, height: one.height - other.height };
}

const NO_GAP: Perch = { x: 0, z: 0, height: 0 };

/**
 * The rest of the world is drawn a little in the past, but the hand of this person is not. What they
 * hold and what they throw is drawn where the page already knows that it is, so it moves together
 * with the mouse. At both ends it slides to where the server has it.
 */
export class HeldAhead {
  private held: Held | null = null;
  private thrown: Throw | null = null;
  /** Who is drawn out of the place of the server, and how far from the place that they should have. */
  private settling: { foe: string | null; gap: Perch } | null = null;
  private last: Held | null = null;

  follow<Any extends Seen>(match: Any, seconds: number): Any {
    const ahead = this.readAhead(match, seconds);
    const foe = ahead === null ? this.last?.foe : ahead.foe;

    if (foe === undefined) {
      return match;
    }

    const world = placeInWorld(match, foe);
    const wanted = ahead?.place ?? world;

    if (wanted === null) {
      this.last = null;
      this.settling = null;

      return match;
    }

    const gap = this.settle({ foe, place: wanted }, { world, isAhead: ahead !== null }, seconds);
    const place = {
      x: wanted.x + gap.x,
      z: wanted.z + gap.z,
      height: Math.max(wanted.height + gap.height, 0),
    };
    const isOver = ahead === null && Math.hypot(gap.x, gap.z, gap.height) < SETTLED_METERS;

    this.last = isOver ? null : { foe, place };
    this.isAhead = ahead !== null;

    return moveHeld(match, foe, place);
  }

  /** If the last picture did not follow the server. */
  private isAhead = false;

  /** A change of who says the place starts from where it was drawn, and then slides. */
  private settle(
    { foe, place }: Held,
    { world, isAhead }: { world: Perch | null; isAhead: boolean },
    seconds: number,
  ): Perch {
    const drawn = this.last?.foe === foe ? this.last.place : world;

    if (this.settling?.foe !== foe || this.isAhead !== isAhead) {
      this.settling = { foe, gap: drawn === null ? NO_GAP : gapBetween(drawn, place) };

      return this.settling.gap;
    }

    const left = 1 - approach(SETTLE_PER_SECOND, seconds);
    const { x, z, height } = this.settling.gap;

    this.settling = { foe, gap: { x: x * left, z: z * left, height: height * left } };

    return this.settling.gap;
  }

  private readAhead(match: Seen, seconds: number): Held | null {
    const { carried, action, actionSeconds } = match.player;

    if (carried !== null) {
      const { foe, x, z, height } = carried;

      this.held = { foe, place: { x, z, height } };
      this.thrown = null;

      return this.held;
    }

    if (this.held !== null && action.kind === "hurl") {
      const { foe, place } = this.held;
      const body = match.enemies.find(({ id }) => id === foe);

      this.thrown = {
        foe,
        flight: flightOf(place, action.target, body),
        seconds: actionSeconds - HURL.releasesAt,
      };
      this.held = null;

      return { foe, place };
    }

    this.held = null;

    return this.fly(match, seconds);
  }

  /** The throw goes on alone, until the server also shows its end. */
  private fly(match: Seen, seconds: number): Held | null {
    const { thrown } = this;

    if (thrown === null) {
      return null;
    }

    thrown.seconds += seconds;

    const { foe, flight } = thrown;
    const isInAir = match.grasps.some((grasp) => grasp.owner === ME && grasp.foe === foe);
    const endsAt = flight.steps / STEPS_PER_SECOND;
    const isWaiting = isInAir && thrown.seconds < endsAt + MOST_LATE_SECONDS;

    if (thrown.seconds >= endsAt && !isWaiting) {
      this.thrown = null;

      return null;
    }

    return { foe, place: placeInFlight(flight, Math.max(thrown.seconds, 0) * STEPS_PER_SECOND) };
  }
}

/** Where the server has it. Null for a thing that it does not show, or for who is not there anymore. */
function placeInWorld({ enemies, grasps }: Seen, foe: string | null): Perch | null {
  if (foe === null) {
    return grasps.find(({ owner, foe: held }) => owner === ME && held === null) ?? null;
  }

  const enemy = enemies.find(({ id }) => id === foe);

  return enemy === undefined || enemy.action.kind === "dying" || enemy.action.kind === "gone"
    ? null
    : enemy;
}

/** The body and the light around it go to the same place. */
function moveHeld<Any extends Seen>(match: Any, foe: string | null, place: Perch): Any {
  return {
    ...match,
    enemies: match.enemies.map((enemy) => (enemy.id === foe ? { ...enemy, ...place } : enemy)),
    grasps: match.grasps.map((grasp) =>
      grasp.owner === ME && grasp.foe === foe ? { ...grasp, ...place } : grasp,
    ),
  };
}
