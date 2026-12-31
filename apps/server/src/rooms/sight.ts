import {
  type Action,
  type Arrow,
  type Beast,
  changeCalled,
  type Drawing,
  ENEMIES,
  type Enemy,
  type GroundPoint,
  type LunarField,
  type Match,
  type MatchEvent,
  metersBetween,
  type Player,
  RIPE,
  type ThrownAxe,
} from "@nelcota/game";
import { AT_REST, type Friend, type SentEnemy, type SentState } from "@nelcota/protocol";

/** A little farther than the camera and the map of the page show. */
const SIGHT_METERS = 34;

/** Everything about one person that only their own page has to know. */
interface OwnState extends Pick<SentState, "step" | "done" | "early" | "events"> {
  /** The friend that they asked to follow. */
  readonly watching?: string | null;
}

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
  return metersBetween(one, other) <= SIGHT_METERS;
}

function isSeen(event: MatchEvent, me: string, eyes: GroundPoint): boolean {
  if ("who" in event && event.who === me) {
    return true;
  }

  switch (event.kind) {
    case "powerFull":
    case "paid":
      return false; // only its owner cares
    case "landed":
      return isNear(event.to, eyes);
    default:
      return isNear(event, eyes);
  }
}

function isBossGone({ kind, health }: Enemy): boolean {
  return health === 0 && ENEMIES[kind].isBoss;
}

/** The camera shows the enemy or the branch where it would be hanging. */
function isEnemySeen(enemy: Enemy, eyes: GroundPoint): boolean {
  // Who never comes back in the phase must not look awake at home, on the page of who comes from far.
  if (isBossGone(enemy)) {
    return true;
  }

  // The page already has the initial fruit. A new one on the same branch still needs its own clock.
  return enemy.action !== RIPE && (isNear(enemy, eyes) || isNear(enemy.perch, eyes));
}

/** Undefined leaves the message, and the page puts the usual value back. */
function unlessAtRest<Key extends keyof typeof AT_REST>(
  key: Key,
  value: Enemy[Key],
): Enemy[Key] | undefined {
  return value === AT_REST[key] ? undefined : value;
}

function describeEnemy(enemy: Enemy): SentEnemy {
  const { id, x, z, heading, health, action } = enemy;

  return {
    id,
    x: round(x),
    z: round(z),
    height: unlessAtRest("height", round(enemy.height)),
    heading: round(heading),
    health: round(health),
    isAngry: unlessAtRest("isAngry", enemy.isAngry),
    part: unlessAtRest("part", enemy.part),
    chillSteps: unlessAtRest("chillSteps", enemy.chillSteps),
    bleedSteps: unlessAtRest("bleedSteps", enemy.bleedSteps),
    burnSteps: unlessAtRest("burnSteps", enemy.burnSteps),
    blazeSteps: unlessAtRest("blazeSteps", enemy.blazeSteps),
    slowSteps: unlessAtRest("slowSteps", enemy.slowSteps),
    seal: unlessAtRest("seal", enemy.seal),
    action,
  };
}

/** The daggers of a friend move in every step, and half a millimeter says nothing. */
function describeStorm(storm: Player["storm"]): Player["storm"] {
  return storm === null
    ? null
    : {
        ...storm,
        marks: storm.marks.map((mark) => ({
          ...mark,
          x: round(mark.x),
          z: round(mark.z),
          heading: round(mark.heading),
          metersLeft: round(mark.metersLeft),
        })),
      };
}

function describeFriend({ id, nickname, isAway }: Presence, player: Player): Friend {
  const { hero, outfit, x, z, heading, speed, health, rebirths } = player;
  const { unarmedSteps, night, ailment, barrier, form, storm } = player;
  const action: Action = player.action;

  return {
    id,
    nickname,
    hero,
    outfit,
    x: round(x),
    z: round(z),
    heading: round(heading),
    speed: round(speed),
    health: round(health),
    rebirths,
    ailment,
    action,
    unarmedSteps,
    night,
    barrier,
    form,
    storm: describeStorm(storm),
    isAway,
  };
}

/** The match also knows who it already hit, and pages refuse a message with more. */
function describeArrow({ id, owner, kind, x, z, heading, steps, isSteady }: Arrow): Arrow {
  return { id, owner, kind, x: round(x), z: round(z), heading: round(heading), steps, isSteady };
}

function describeAxe({ id, owner, x, z, heading, steps }: ThrownAxe): ThrownAxe {
  return { id, owner, x: round(x), z: round(z), heading: round(heading), steps };
}

function describeField({ id, owner, x, z, steps }: LunarField): LunarField {
  return { id, owner, x: round(x), z: round(z), steps };
}

/** Only who is on the ground sees through the eyes of a friend. Any other name changes nothing. */
function eyesOf(match: Match, player: Player, watching: string | null): Player {
  if (watching === null || player.action.kind !== "fallen") {
    return player;
  }

  return match.findPlayer(watching) ?? player;
}

function describeBeast({ x, z, heading, target, ...beast }: Beast): Beast {
  const { id, owner, beast: kind, steps, isRisen, foe } = beast;

  return {
    id,
    owner,
    beast: kind,
    x: round(x),
    z: round(z),
    heading: round(heading),
    steps,
    isRisen,
    foe,
    target: { x: round(target.x), z: round(target.z) },
  };
}

function describeDrawing({ id, owner, beast, x, z, heading, steps }: Drawing): Drawing {
  return { id, owner, beast, x: round(x), z: round(z), heading: round(heading), steps };
}

/** What somebody sees of the match now. Null when they are not in it. */
export function lookAround(
  match: Match,
  me: string,
  people: readonly Presence[],
  { step, done, early, events, watching = null }: OwnState,
): SentState | null {
  const body = match.findBody(me);

  if (body === undefined) {
    return null;
  }

  const { player, presses } = body;
  const eyes = eyesOf(match, player, watching);
  const {
    phase,
    dummies,
    enemies,
    mines,
    hearts,
    defeatedBosses,
    trees,
    rite,
    hope,
    finale,
    ...called
  } = match.readSurroundings();
  const seen = changeCalled(called, (skills) => skills.filter((skill) => isNear(skill, eyes)));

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
      .filter((dummy) => isNear(dummy, eyes))
      .map(({ id, strikeSteps }) => ({ id, strikeSteps })),
    enemies: enemies.filter((enemy) => isEnemySeen(enemy, eyes)).map(describeEnemy),
    ...seen,
    arrows: seen.arrows.map(describeArrow),
    thrownAxes: seen.thrownAxes.map(describeAxe),
    lunarFields: seen.lunarFields.map(describeField),
    beasts: seen.beasts.map(describeBeast),
    drawings: seen.drawings.map(describeDrawing),
    mines: mines.filter((mine) => isNear(mine, eyes)),
    hearts: hearts.filter((heart) => isNear(heart, eyes)),
    phase,
    defeatedBosses,
    trees,
    rite,
    hope,
    finale,
    events: events.filter((event) => isSeen(event, me, eyes)),
  };
}
