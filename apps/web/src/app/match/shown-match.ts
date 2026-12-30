import {
  type Arrow,
  type ArrowRain,
  type Command,
  type Dummy,
  type Enemy,
  type FallingSword,
  type GroundPoint,
  type Heart,
  lerp,
  type MatchEvent,
  type PlaceName,
  type Player,
  STEP_SECONDS,
  type Surroundings,
  turnBetween,
  type Whirlwind,
} from "@nelcota/game";

/** The name of the person of this page in what is drawn, whatever the server calls them. */
export const ME = "me";

const JUMP_METERS = 4;

/** What everybody sees of somebody. */
type Look = Pick<
  Player,
  "hero" | "x" | "z" | "heading" | "speed" | "action" | "health" | "quickSteps"
>;

/** Where somebody is between two steps of the match, ready to be drawn. */
export type ShownPlayer = Look &
  Pick<Player, "waits" | "power"> & {
    /** Seconds since the action started. */
    actionSeconds: number;
  };

/** Somebody else of the same room. */
export interface MatchFriend extends Look {
  readonly id: string;
  readonly nickname: string;
  /** Lost the connection, and may still come back. */
  readonly isAway: boolean;
}

export type ShownFriend = MatchFriend & { actionSeconds: number };

/** The whole match between two steps, and what happened since the last picture. */
export interface ShownMatch {
  player: ShownPlayer;
  friends: ShownFriend[];
  dummies: (Dummy & { strikeSeconds: number })[];
  /** `actionSeconds` counts from the start of the action of each one. */
  enemies: (Enemy & { actionSeconds: number })[];
  whirlwinds: (Whirlwind & { seconds: number })[];
  fallingSwords: (FallingSword & { seconds: number })[];
  arrows: (Arrow & { seconds: number })[];
  arrowRains: (ArrowRain & { seconds: number })[];
  hearts: (Heart & { seconds: number })[];
  phase: Surroundings["phase"];
  defeatedBosses: Surroundings["defeatedBosses"];
  events: MatchEvent[];
}

/** A match that this page plays, wherever its rules run. */
export interface PlayedMatch {
  /** Others may be in it, so it goes on while the menu of this page is open. */
  readonly isShared: boolean;
  travel: (place: PlaceName) => void;
  /** Lets this time pass and tells how everything is now. */
  advance: (command: Command, seconds: number) => ShownMatch;
}

/** Everything but the person of this page. */
export interface World extends Surroundings {
  readonly friends: readonly MatchFriend[];
}

/** A place between two moments of the match. */
export interface Between<Moment> {
  before: Moment;
  after: Moment;
  /** From 0, the first one, to 1, the second one. */
  share: number;
  /** Steps until the second one. */
  lag: number;
}

/** The time also passes between two steps, or the moves would jump on a fast screen. */
function secondsAt(steps: number, lag: number): number {
  return Math.max(steps - lag, 0) * STEP_SECONDS;
}

function placeBetween(
  before: GroundPoint | undefined,
  after: GroundPoint,
  share: number,
): GroundPoint {
  // What was just born has no place before this one, and nobody walks this far between two states.
  const isJump =
    before === undefined || Math.hypot(after.x - before.x, after.z - before.z) > JUMP_METERS;
  const from = isJump ? after : before;

  return { x: lerp(from.x, after.x, share), z: lerp(from.z, after.z, share) };
}

function lookBetween<Any extends Look>({
  before,
  after,
  share,
  lag,
}: Between<Look> & { after: Any }): Any & { actionSeconds: number } {
  const { action } = after;

  return {
    ...after,
    ...placeBetween(before, after, share),
    heading: before.heading + turnBetween(before.heading, after.heading) * share,
    speed: lerp(before.speed, after.speed, share),
    actionSeconds: action.kind === "free" ? 0 : secondsAt(action.steps, lag),
  };
}

export function playerBetween(moment: Between<Player>): ShownPlayer {
  return lookBetween(moment);
}

function enemyBetween(
  before: Enemy | undefined,
  after: Enemy,
  { share, lag }: Between<World>,
): ShownMatch["enemies"][number] {
  // A new fruit appears on its branch, without flying from where the last one died.
  const from = before === undefined || before.action.kind === "gone" ? after : before;

  return {
    ...after,
    ...placeBetween(from, after, share),
    height: lerp(from.height, after.height, share),
    heading: from.heading + turnBetween(from.heading, after.heading) * share,
    actionSeconds: secondsAt(after.action.steps, lag),
  };
}

/** What appears during the fight: a wind, a sword, an arrow, a heart. */
function calledBetween<Called extends GroundPoint & { readonly id: string; steps: number }>(
  before: readonly Called[],
  after: readonly Called[],
  { share, lag }: Between<World>,
): (Called & { seconds: number })[] {
  return after.map((called) => ({
    ...called,
    ...placeBetween(
      before.find(({ id }) => id === called.id),
      called,
      share,
    ),
    seconds: secondsAt(called.steps, lag),
  }));
}

/**
 * The match always walks in steps of the same size, and the screen draws whenever it can. A picture
 * between two steps mixes both, so the movement is smooth on any screen.
 */
export function worldBetween(moment: Between<World>): Omit<ShownMatch, "player" | "events"> {
  const { before, after, share, lag } = moment;

  return {
    friends: after.friends.map((friend) =>
      lookBetween({
        before: before.friends.find(({ id }) => id === friend.id) ?? friend,
        after: friend,
        share,
        lag,
      }),
    ),
    dummies: after.dummies.map((dummy) => ({
      ...dummy,
      strikeSeconds: secondsAt(dummy.strikeSteps, lag),
    })),
    // The list of enemies never changes its order or its size.
    enemies: after.enemies.map((enemy, index) =>
      enemyBetween(before.enemies[index], enemy, moment),
    ),
    whirlwinds: calledBetween(before.whirlwinds, after.whirlwinds, moment),
    fallingSwords: calledBetween(before.fallingSwords, after.fallingSwords, moment),
    arrows: calledBetween(before.arrows, after.arrows, moment),
    arrowRains: calledBetween(before.arrowRains, after.arrowRains, moment),
    hearts: calledBetween(before.hearts, after.hearts, moment),
    phase: after.phase,
    defeatedBosses: after.defeatedBosses,
  };
}
