import {
  type Blessing,
  type Called,
  type Command,
  type Dummy,
  type Enemy,
  ENEMY_LIFE,
  type Finale,
  type GroundPoint,
  type Heart,
  lerp,
  type MatchEvent,
  metersBetween,
  type Mine,
  type Player,
  RIPE,
  STEP_SECONDS,
  type Surroundings,
  turnTowards,
} from "@nelcota/game";

/** The name of the person of this page in what is drawn, whatever the server calls them. */
export const ME = "me";

const JUMP_METERS = 4;

/** Seconds since each of these started. */
interface Clocks {
  actionSeconds: number;
  /** 0 when there is none. */
  ailmentSeconds: number;
}

/** What everybody sees of somebody. */
type Look = Pick<
  Player,
  | "hero"
  | "outfit"
  | "x"
  | "z"
  | "heading"
  | "speed"
  | "action"
  | "health"
  | "rebirths"
  | "unarmedSteps"
  | "night"
  | "mirror"
  | "ailment"
  | "barrier"
  | "form"
  | "storm"
>;

/** Where somebody is between two steps of the match, ready to be drawn. */
export type ShownPlayer = Look &
  Pick<Player, "carried" | "waits" | "power" | "drinks" | "stamina" | "gifts" | "purse"> &
  Clocks;

/** Somebody else of the same room. */
export interface MatchFriend extends Look {
  readonly id: string;
  readonly nickname: string;
  /** Lost the connection, and may still come back. */
  readonly isAway: boolean;
}

export type ShownFriend = MatchFriend & Clocks;

/** The skills on their way, with the seconds since each one was called. */
type ShownCalled = {
  [Kind in keyof Called]: readonly (Called[Kind][number] & { seconds: number })[];
};

export type ShownFinale = Finale & { readonly seconds: number };

/** The whole match between two steps, and what happened since the last picture. */
export interface ShownMatch extends ShownCalled {
  player: ShownPlayer;
  friends: ShownFriend[];
  dummies: (Dummy & { strikeSeconds: number })[];
  /** `actionSeconds` counts from the start of the action of each one. */
  enemies: (Enemy & { actionSeconds: number })[];
  /** `fuseSeconds` counts since somebody lit it. */
  mines: (Mine & { seconds: number; fuseSeconds: number | null })[];
  hearts: (Heart & { seconds: number })[];
  phase: Surroundings["phase"];
  defeatedBosses: Surroundings["defeatedBosses"];
  trees: Surroundings["trees"];
  /** `wakingSeconds` counts since the sun was full. */
  rite: Surroundings["rite"] & { wakingSeconds: number | null };
  hope: Surroundings["hope"];
  /** `seconds` counts since its stage started. */
  finale: ShownFinale | null;
  events: MatchEvent[];
}

/** A match that this page plays, whose rules run in the server. */
export interface PlayedMatch {
  /** Others may be in it, so it goes on while the menu of this page is open. */
  readonly isShared: boolean;
  /** Asks for one of the blessings that are offered. The answer comes with the next states. */
  bless: (blessing: Blessing) => void;
  /** Who is on the ground follows this friend, so the next states show what is around them. */
  watch: (friend: string | null) => void;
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
  const isJump = before === undefined || metersBetween(before, after) > JUMP_METERS;
  const from = isJump ? after : before;

  return { x: lerp(from.x, after.x, share), z: lerp(from.z, after.z, share) };
}

/** The daggers are fast, so they also fly between two steps. */
function stormBetween(
  before: Player["storm"],
  after: Player["storm"],
  share: number,
): Player["storm"] {
  if (before === null || after === null || after.marks.length === 0) {
    return after;
  }

  return {
    ...after,
    marks: after.marks.map((mark) => ({
      ...mark,
      ...placeBetween(
        before.marks.find(({ id }) => id === mark.id),
        mark,
        share,
      ),
    })),
  };
}

function lookBetween<Any extends Look>({
  before,
  after,
  share,
  lag,
}: Between<Look> & { after: Any }): Any & Clocks {
  const { action, ailment } = after;

  return {
    ...after,
    ...placeBetween(before, after, share),
    heading: turnTowards(before.heading, after.heading, share),
    speed: lerp(before.speed, after.speed, share),
    storm: stormBetween(before.storm, after.storm, share),
    actionSeconds: action.kind === "free" ? 0 : secondsAt(action.steps, lag),
    ailmentSeconds: ailment === null ? 0 : secondsAt(ailment.steps, lag),
  };
}

function carriedBetween({ before, after, share }: Between<Player>): Player["carried"] {
  const [from, to] = [before.carried, after.carried];

  return from === null || to === null || from.foe !== to.foe
    ? to
    : { ...to, ...placeBetween(from, to, share), height: lerp(from.height, to.height, share) };
}

export function playerBetween(moment: Between<Player>): ShownPlayer {
  return { ...lookBetween(moment), carried: carriedBetween(moment) };
}

/** A fruit that has never moved has the same pose in every snapshot of its phase. */
const onBranch = new WeakMap<Enemy, ShownMatch["enemies"][number]>();

function enemyBetween(
  before: Enemy | undefined,
  after: Enemy,
  { share, lag }: Between<World>,
): ShownMatch["enemies"][number] {
  if (before === after && after.action === RIPE) {
    const shown = onBranch.get(after);

    if (shown !== undefined) {
      return shown;
    }

    const ripe = Object.freeze({ ...after, actionSeconds: ENEMY_LIFE.growing });

    onBranch.set(after, ripe);

    return ripe;
  }

  // A new fruit appears on its branch, without flying from where the last one died.
  const from = before === undefined || before.action.kind === "gone" ? after : before;
  const { x, z } = placeBetween(from, after, share);

  return {
    ...after,
    x,
    z,
    height: lerp(from.height, after.height, share),
    heading: turnTowards(from.heading, after.heading, share),
    actionSeconds: after.action === RIPE ? ENEMY_LIFE.growing : secondsAt(after.action.steps, lag),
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

/** The sun fills without steps, and goes back to nothing at once. */
function riteBetween({ before, after, share, lag }: Between<World>): ShownMatch["rite"] {
  const { rite } = after;
  const isFilling = rite.share > before.rite.share;

  return {
    ...rite,
    share: isFilling ? lerp(before.rite.share, rite.share, share) : rite.share,
    wakingSeconds: rite.wakingSteps === null ? null : secondsAt(rite.wakingSteps, lag),
  };
}

/** What floats also goes up and down between two steps. */
function graspsBetween(moment: Between<World>): ShownMatch["grasps"] {
  const { before, after, share } = moment;

  return calledBetween(before.grasps, after.grasps, moment).map((grasp) => {
    const from = before.grasps.find(({ id }) => id === grasp.id) ?? grasp;

    return { ...grasp, height: lerp(from.height, grasp.height, share) };
  });
}

/**
 * The match always walks in steps of the same size, and the screen draws whenever it can. A picture
 * between two steps mixes both, so the movement is smooth on any screen.
 */
export function worldBetween(moment: Between<World>): Omit<ShownMatch, "player" | "events"> {
  const { before, after, share, lag } = moment;
  // The list of enemies keeps its order and its size during a phase, and each try has its own.
  const isSameTry = before.phase === after.phase && before.hope.losses === after.hope.losses;
  const enemiesBefore = isSameTry ? before.enemies : [];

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
    enemies: after.enemies.map((enemy, index) => enemyBetween(enemiesBefore[index], enemy, moment)),
    whirlwinds: calledBetween(before.whirlwinds, after.whirlwinds, moment),
    fallingSwords: calledBetween(before.fallingSwords, after.fallingSwords, moment),
    arrows: calledBetween(before.arrows, after.arrows, moment),
    arrowRains: calledBetween(before.arrowRains, after.arrowRains, moment),
    thrownAxes: calledBetween(before.thrownAxes, after.thrownAxes, moment),
    batFlocks: calledBetween(before.batFlocks, after.batFlocks, moment),
    lunarFields: calledBetween(before.lunarFields, after.lunarFields, moment),
    umbralRifts: calledBetween(before.umbralRifts, after.umbralRifts, moment),
    leafSpheres: calledBetween(before.leafSpheres, after.leafSpheres, moment),
    hearths: calledBetween(before.hearths, after.hearths, moment),
    lavaMeteors: calledBetween(before.lavaMeteors, after.lavaMeteors, moment),
    grasps: graspsBetween(moment),
    mines: after.mines.map((mine) => ({
      ...mine,
      seconds: secondsAt(mine.steps, lag),
      fuseSeconds: mine.fuseSteps === null ? null : secondsAt(mine.fuseSteps, lag),
    })),
    hearts: calledBetween(before.hearts, after.hearts, moment),
    phase: after.phase,
    defeatedBosses: after.defeatedBosses,
    trees: after.trees,
    rite: riteBetween(moment),
    hope: after.hope,
    finale:
      after.finale === null
        ? null
        : { ...after.finale, seconds: secondsAt(after.finale.steps, lag) },
  };
}
