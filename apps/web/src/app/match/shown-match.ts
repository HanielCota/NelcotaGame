import {
  type Command,
  type Dummy,
  type Enemy,
  type FallingSword,
  type GroundPoint,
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
type Look = Pick<Player, "x" | "z" | "heading" | "speed" | "action" | "health">;

/** Where somebody is between two steps of the match, ready to be drawn. */
export type ShownPlayer = Look &
  Pick<Player, "waits" | "power"> & {
    /** Seconds since the action started. */
    actionSeconds: number;
  };

/** Somebody else of the same room. */
export interface MatchFriend extends Look {
  readonly id: string;
  readonly nickname: string | null;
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

function mix(from: number, to: number, share: number): number {
  return from + (to - from) * share;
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

  return { x: mix(from.x, after.x, share), z: mix(from.z, after.z, share) };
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
    speed: mix(before.speed, after.speed, share),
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
    height: mix(from.height, after.height, share),
    heading: from.heading + turnBetween(from.heading, after.heading) * share,
    actionSeconds: secondsAt(after.action.steps, lag),
  };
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
    whirlwinds: after.whirlwinds.map((wind) => ({
      ...wind,
      ...placeBetween(
        before.whirlwinds.find(({ id }) => id === wind.id),
        wind,
        share,
      ),
      seconds: secondsAt(wind.steps, lag),
    })),
    fallingSwords: after.fallingSwords.map((sword) => ({
      ...sword,
      seconds: secondsAt(sword.steps, lag),
    })),
    phase: after.phase,
    defeatedBosses: after.defeatedBosses,
  };
}
