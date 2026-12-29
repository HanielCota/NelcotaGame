import {
  type Command,
  createMatch,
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

export const ME = "me";

/** Where somebody is between two steps of the match, ready to be drawn. */
export type ShownPlayer = Pick<
  Player,
  "x" | "z" | "heading" | "speed" | "action" | "waits" | "power" | "health"
> & {
  /** Seconds since the action started. */
  actionSeconds: number;
};

/** The whole match between two steps, and what happened since the last picture. */
export interface ShownMatch {
  player: ShownPlayer;
  dummies: (Dummy & { strikeSeconds: number })[];
  /** `actionSeconds` counts from the start of the action of each one. */
  enemies: (Enemy & { actionSeconds: number })[];
  whirlwinds: (Whirlwind & { seconds: number })[];
  fallingSwords: (FallingSword & { seconds: number })[];
  events: MatchEvent[];
}

/** A match with one person, inside the page. */
export interface LocalMatch {
  travel: (place: PlaceName) => void;
  /** Runs the steps that fit in this time and tells how everything is now. */
  advance: (command: Command, seconds: number) => ShownMatch;
}

interface Moment {
  player: Player;
  surroundings: Surroundings;
}

function mix(from: number, to: number, share: number): number {
  return from + (to - from) * share;
}

/** The time also passes between two steps, or the moves would jump on a fast screen. */
function secondsAt(steps: number, share: number): number {
  return steps === 0 ? 0 : (steps - 1 + share) * STEP_SECONDS;
}

function placeBetween(
  before: GroundPoint | undefined,
  after: GroundPoint,
  share: number,
): GroundPoint {
  const from = before ?? after; // what was just born has no place before this one

  return { x: mix(from.x, after.x, share), z: mix(from.z, after.z, share) };
}

function playerBetween(before: Player, after: Player, share: number): ShownPlayer {
  const { action, waits, power, health } = after;

  return {
    ...placeBetween(before, after, share),
    heading: before.heading + turnBetween(before.heading, after.heading) * share,
    speed: mix(before.speed, after.speed, share),
    action,
    actionSeconds: action.kind === "free" ? 0 : secondsAt(action.steps, share),
    waits,
    power,
    health,
  };
}

function enemyBetween(
  before: Enemy | undefined,
  after: Enemy,
  share: number,
): ShownMatch["enemies"][number] {
  // A new fruit appears on its branch, without flying from where the last one died.
  const from = before === undefined || before.action.kind === "gone" ? after : before;

  return {
    ...after,
    ...placeBetween(from, after, share),
    height: mix(from.height, after.height, share),
    heading: from.heading + turnBetween(from.heading, after.heading) * share,
    actionSeconds: secondsAt(after.action.steps, share),
  };
}

/**
 * The match always walks in steps of the same size, and the screen draws whenever it can. A picture
 * between two steps mixes both, so the movement is smooth on any screen.
 */
function between(before: Moment, after: Moment, share: number): Omit<ShownMatch, "events"> {
  const { dummies, enemies, whirlwinds, fallingSwords } = after.surroundings;

  return {
    player: playerBetween(before.player, after.player, share),
    dummies: dummies.map((dummy) => ({
      ...dummy,
      strikeSeconds: secondsAt(dummy.strikeSteps, share),
    })),
    // The list of enemies never changes its order or its size.
    enemies: enemies.map((enemy, index) =>
      enemyBetween(before.surroundings.enemies[index], enemy, share),
    ),
    whirlwinds: whirlwinds.map((wind) => ({
      ...wind,
      ...placeBetween(
        before.surroundings.whirlwinds.find(({ id }) => id === wind.id),
        wind,
        share,
      ),
      seconds: secondsAt(wind.steps, share),
    })),
    fallingSwords: fallingSwords.map((sword) => ({
      ...sword,
      seconds: secondsAt(sword.steps, share),
    })),
  };
}

export function playLocalMatch(place: PlaceName): LocalMatch {
  const match = createMatch();
  let waiting = 0;

  function readMoment(): Moment {
    const player = match.findPlayer(ME);

    if (player === undefined) {
      throw new Error("The person of this page left the match.");
    }

    return { player, surroundings: match.readSurroundings() };
  }

  match.join(ME, place);

  let before = readMoment();
  let after = before;

  return {
    travel(destination) {
      match.travel(ME, destination);
      before = readMoment();
      after = before;
    },
    advance(command, seconds) {
      const events: MatchEvent[] = [];

      match.command(ME, command);
      waiting += seconds;

      while (waiting >= STEP_SECONDS) {
        const news = match.step();
        const hasRisen = news.some((event) => event.kind === "rose" && event.who === ME);

        events.push(...news);
        before = after;
        after = readMoment();
        before = hasRisen ? after : before; // or the body would slide over the map
        waiting -= STEP_SECONDS;
      }

      return { ...between(before, after, waiting / STEP_SECONDS), events };
    },
  };
}
