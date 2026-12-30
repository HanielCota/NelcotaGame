import {
  type Action,
  type Arrow,
  type Enemy,
  type GroundPoint,
  type Match,
  type MatchEvent,
  type Player,
} from "@nelcota/game";
import type { Friend, MatchState, SeenEnemy } from "@nelcota/protocol";

/** A little farther than the camera and the map of the page show. */
const SIGHT_METERS = 34;

/** Everything about one person that only their own page has to know. */
type OwnState = Pick<MatchState, "step" | "done" | "early" | "events">;

/** Who is in the room, and if their connection was lost. */
export interface Presence {
  readonly id: string;
  readonly nickname: string;
  readonly isAway: boolean;
}

/** To the millimeter. More than this nobody sees, and it is most of the size of a message. */
function round(value: number): number {
  return Math.round(value * 1000) / 1000;
}

function isNear(one: GroundPoint, other: GroundPoint): boolean {
  return Math.hypot(one.x - other.x, one.z - other.z) <= SIGHT_METERS;
}

function isSeen(event: MatchEvent, me: string, eyes: GroundPoint): boolean {
  if ("who" in event && event.who === me) {
    return true;
  }

  switch (event.kind) {
    case "powerFull":
      return false; // only its owner cares
    case "landed":
      return isNear(event.to, eyes);
    default:
      return isNear(event, eyes);
  }
}

/** The camera shows the enemy or the branch where it would be hanging. */
function isEnemySeen(enemy: Enemy, eyes: GroundPoint): boolean {
  return isNear(enemy, eyes) || isNear(enemy.perch, eyes);
}

function describeEnemy(enemy: Enemy): SeenEnemy {
  const { id, x, z, height, heading, health, isAngry, chillSteps, action } = enemy;

  return {
    id,
    x: round(x),
    z: round(z),
    height: round(height),
    heading: round(heading),
    health: round(health),
    isAngry,
    chillSteps,
    action,
  };
}

function describeFriend({ id, nickname, isAway }: Presence, player: Player): Friend {
  const { hero, x, z, heading, speed, health, quickSteps } = player;
  const action: Action = player.action;

  return {
    id,
    nickname,
    hero,
    x: round(x),
    z: round(z),
    heading: round(heading),
    speed: round(speed),
    health: round(health),
    action,
    quickSteps,
    isAway,
  };
}

/** The match also knows who it already hit, and pages refuse a message with more. */
function describeArrow({ id, owner, kind, x, z, heading, steps, isSteady }: Arrow): Arrow {
  return { id, owner, kind, x: round(x), z: round(z), heading: round(heading), steps, isSteady };
}

/** What somebody sees of the match now. Null when they are not in it. */
export function lookAround(
  match: Match,
  me: string,
  people: readonly Presence[],
  { step, done, early, events }: OwnState,
): MatchState | null {
  const body = match.findBody(me);

  if (body === undefined) {
    return null;
  }

  const { player, presses } = body;
  const { phase, dummies, enemies, defeatedBosses, ...called } = match.readSurroundings();

  return {
    step,
    done,
    early,
    player,
    presses: [...presses],
    friends: people.flatMap((person) => {
      const friend = person.id === me ? undefined : match.findPlayer(person.id);

      return friend === undefined ? [] : [describeFriend(person, friend)];
    }),
    dummies: dummies
      .filter((dummy) => isNear(dummy, player))
      .map(({ id, strikeSteps }) => ({ id, strikeSteps })),
    enemies: enemies.filter((enemy) => isEnemySeen(enemy, player)).map(describeEnemy),
    whirlwinds: called.whirlwinds.filter((wind) => isNear(wind, player)),
    fallingSwords: called.fallingSwords.filter((sword) => isNear(sword, player)),
    arrows: called.arrows.filter((arrow) => isNear(arrow, player)).map(describeArrow),
    arrowRains: called.arrowRains.filter((rain) => isNear(rain, player)),
    hearts: called.hearts.filter((heart) => isNear(heart, player)),
    phase,
    defeatedBosses,
    events: events.filter((event) => isSeen(event, me, player)),
  };
}
