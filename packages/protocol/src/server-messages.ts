import type {
  Arrow,
  ArrowRain,
  Barrier,
  BatFlock,
  BossKind,
  BoundTree,
  Called,
  Care,
  Dummy,
  Enemy,
  FallingSword,
  Finale,
  Heart,
  Hearth,
  HeroKind,
  Hope,
  LavaMeteor,
  LunarField,
  MatchEvent,
  Mine,
  OutfitName,
  Phase,
  Player,
  Rite,
  Seal,
  Tally,
  ThrownAxe,
  UmbralRift,
  Want,
  Whirlwind,
} from "@nelcota/game";
import { BOSSES, FINALE_STAGES, PHASES, WANTS } from "@nelcota/game";
import * as v from "valibot";

import { action, enemyAction } from "./actions";
import { arrowKind, bossKind, matchEvent } from "./events";
import { hero, nickname, roomCode, speech, ticket } from "./page-messages";
import { createReader } from "./read-message";
import {
  ailment,
  amount,
  coins,
  drinks,
  gifts,
  id,
  levels,
  listOf,
  outfit,
  place,
  rebirths,
  steps,
  total,
} from "./values";

/** Small groups play together. */
export const MAX_PLAYERS = 4;

/** The match runs 60 steps per second, and the state goes 20 times per second. */
export const STEPS_PER_STATE = 3;

const MAX_SERVER_MESSAGE = 256_000;
const MAX_THINGS = 200;
const MAX_EVENTS = 1000;

/** Somebody in the room, before the match starts. */
export interface Person {
  readonly id: string;
  readonly nickname: string;
  readonly hero: HeroKind;
  readonly outfit: OutfitName | null;
  /** Starts the match. It is who entered first among the ones who are connected. */
  readonly isHost: boolean;
  readonly isReady: boolean;
  /** The connection was lost, and the place is kept for a while. */
  readonly isAway: boolean;
}

/** The room while people gather. The match does not exist yet. */
export interface WaitingRoom {
  /** One for each place, always in the same order. An empty one is null. */
  readonly seats: readonly (Person | null)[];
  /** Nobody is missing, so the host may start. */
  readonly canStart: boolean;
}

/** Somebody else of the room. */
export type Friend = Pick<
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
  | "ailment"
  | "barrier"
> & {
  readonly id: string;
  readonly nickname: string;
  /** The connection was lost, and the place is kept for a while. */
  readonly isAway: boolean;
};

/** What changes in an enemy. The rest is the same in every match of a phase, so the page already has it. */
export type SeenEnemy = Pick<
  Enemy,
  | "id"
  | "x"
  | "z"
  | "height"
  | "heading"
  | "health"
  | "isAngry"
  | "part"
  | "chillSteps"
  | "bleedSteps"
  | "burnSteps"
  | "blazeSteps"
  | "slowSteps"
  | "seal"
  | "action"
>;

export type SeenDummy = Pick<Dummy, "id" | "strikeSteps">;

/** What one person sees of the match after a step. */
export interface MatchState extends Called {
  readonly step: number;
  /** How many commands of this person are over, since the last welcome. */
  readonly done: number;
  /** How many of the next commands the server already guessed, because they were late. */
  readonly early: number;
  readonly player: Player;
  readonly presses: readonly (readonly [Want, number])[];
  readonly friends: readonly Friend[];
  readonly dummies: readonly SeenDummy[];
  /** Only who is near. Everybody else is at home, as in the start of the phase. */
  readonly enemies: readonly SeenEnemy[];
  readonly mines: readonly Mine[];
  readonly hearts: readonly Heart[];
  readonly phase: Phase;
  /** Everybody of the room defeats them together, near or far. */
  readonly defeatedBosses: readonly BossKind[];
  readonly trees: readonly BoundTree[];
  readonly rite: Rite;
  readonly hope: Hope;
  readonly finale: Finale | null;
  /** What happened since the last state. */
  readonly events: readonly MatchEvent[];
}

/** What one person did in a match that was won. */
export interface Result extends Tally {
  readonly id: string;
  readonly nickname: string;
  readonly hero: HeroKind;
  readonly outfit: OutfitName | null;
}

/** What somebody said in the chat of the room. */
export interface TalkLine {
  readonly who: string;
  /** The one of that moment, because it may change or leave. */
  readonly nickname: string;
  readonly text: string;
}

/** How many lines a room remembers, for who enters or comes back. */
export const MAX_TALK_LINES = 50;

const night = v.strictObject({ steps, heals: amount });

const barrier: v.GenericSchema<unknown, Barrier | null> = v.nullable(
  v.strictObject({ owner: id, health: amount, steps }),
);

const player: v.GenericSchema<unknown, Player> = v.strictObject({
  hero,
  levels,
  outfit,
  drinks,
  gifts,
  rebirths,
  purse: coins,
  ...place,
  heading: amount,
  speed: amount,
  action,
  waits: v.strictObject({
    dodge: steps,
    whirlwind: steps,
    dash: steps,
    parry: steps,
    drink: steps,
  }),
  power: amount,
  combo: v.strictObject({ next: v.picklist([0, 1, 2]), steps }),
  health: amount,
  safeSteps: steps,
  breathlessSteps: steps,
  stamina: amount,
  windedSteps: steps,
  unarmedSteps: steps,
  night,
  ailment,
  resistSteps: steps,
  barrier,
});

const friend: v.GenericSchema<unknown, Friend> = v.strictObject({
  id,
  nickname,
  hero,
  outfit,
  ...place,
  heading: amount,
  speed: amount,
  action,
  health: amount,
  rebirths,
  unarmedSteps: steps,
  night,
  ailment,
  barrier,
  isAway: v.boolean(),
});

/** One for each side of a boss. */
const MAX_SHARDS = 4;

const seal: v.GenericSchema<unknown, Seal> = v.strictObject({
  kind: v.picklist(["moon", "eclipse"]),
  steps,
  shards: listOf(steps, MAX_SHARDS),
});

const seenEnemy: v.GenericSchema<unknown, SeenEnemy> = v.strictObject({
  id,
  ...place,
  height: amount,
  heading: amount,
  health: amount,
  isAngry: v.boolean(),
  part: v.picklist([1, 2, 3]),
  chillSteps: steps,
  bleedSteps: steps,
  burnSteps: steps,
  blazeSteps: steps,
  slowSteps: steps,
  seal: v.nullable(seal),
  action: enemyAction,
});

const whirlwind: v.GenericSchema<unknown, Whirlwind> = v.strictObject({
  id,
  owner: id,
  ...place,
  heading: amount,
  steps,
});

const fallingSword: v.GenericSchema<unknown, FallingSword> = v.strictObject({
  id,
  owner: id,
  ...place,
  steps,
});

const arrowRain: v.GenericSchema<unknown, ArrowRain> = v.strictObject({
  id,
  owner: id,
  ...place,
  steps,
});

const arrow: v.GenericSchema<unknown, Arrow> = v.strictObject({
  id,
  owner: id,
  kind: arrowKind,
  ...place,
  heading: amount,
  steps,
  isSteady: v.boolean(),
});

const thrownAxe: v.GenericSchema<unknown, ThrownAxe> = v.strictObject({
  id,
  owner: id,
  ...place,
  heading: amount,
  steps,
});

const batFlock: v.GenericSchema<unknown, BatFlock> = v.strictObject({
  id,
  owner: id,
  ...place,
  steps,
});

const lunarField: v.GenericSchema<unknown, LunarField> = v.strictObject({
  id,
  owner: id,
  ...place,
  steps,
});

const umbralRift: v.GenericSchema<unknown, UmbralRift> = v.strictObject({
  id,
  owner: id,
  ...place,
  steps,
});

const hearth: v.GenericSchema<unknown, Hearth> = v.strictObject({
  id,
  owner: id,
  ...place,
  steps,
});

const lavaMeteor: v.GenericSchema<unknown, LavaMeteor> = v.strictObject({
  id,
  owner: id,
  ...place,
  steps,
});

const heart: v.GenericSchema<unknown, Heart> = v.strictObject({ id, ...place, steps });

const mine: v.GenericSchema<unknown, Mine> = v.strictObject({
  id,
  foe: id,
  ...place,
  steps,
  fuseSteps: v.nullable(steps),
});

const care: v.GenericSchema<unknown, Care> = v.strictObject({ who: id, steps });

const hope: v.GenericSchema<unknown, Hope> = v.strictObject({
  rebirthsLeft: rebirths,
  haul: v.nullable(care),
  vigil: v.nullable(care),
  canBossesHeal: v.boolean(),
  isLost: v.boolean(),
  losses: total,
});

const finale: v.GenericSchema<unknown, Finale> = v.strictObject({
  stage: v.picklist(FINALE_STAGES),
  steps,
});

const boundTree: v.GenericSchema<unknown, BoundTree> = v.strictObject({
  boss: bossKind,
  bark: steps,
});

const rite: v.GenericSchema<unknown, Rite> = v.strictObject({
  share: v.pipe(v.number(), v.minValue(0), v.maxValue(1)),
  wakingSteps: v.nullable(steps),
});

const matchState: v.GenericSchema<unknown, MatchState> = v.strictObject({
  step: steps,
  done: steps,
  early: steps,
  player,
  presses: listOf(v.tuple([v.picklist(WANTS), steps]), WANTS.length),
  friends: listOf(friend, MAX_PLAYERS - 1),
  dummies: listOf(v.strictObject({ id, strikeSteps: steps }), MAX_THINGS),
  enemies: listOf(seenEnemy, MAX_THINGS),
  whirlwinds: listOf(whirlwind, MAX_THINGS),
  fallingSwords: listOf(fallingSword, MAX_THINGS),
  arrows: listOf(arrow, MAX_THINGS),
  arrowRains: listOf(arrowRain, MAX_THINGS),
  thrownAxes: listOf(thrownAxe, MAX_THINGS),
  batFlocks: listOf(batFlock, MAX_THINGS),
  lunarFields: listOf(lunarField, MAX_THINGS),
  umbralRifts: listOf(umbralRift, MAX_THINGS),
  hearths: listOf(hearth, MAX_THINGS),
  lavaMeteors: listOf(lavaMeteor, MAX_THINGS),
  mines: listOf(mine, MAX_THINGS),
  hearts: listOf(heart, MAX_THINGS),
  phase: v.picklist(PHASES),
  defeatedBosses: listOf(bossKind, BOSSES.length),
  trees: listOf(boundTree, BOSSES.length),
  rite,
  hope,
  finale: v.nullable(finale),
  events: listOf(matchEvent, MAX_EVENTS),
});

const person: v.GenericSchema<unknown, Person> = v.strictObject({
  id,
  nickname,
  hero,
  outfit,
  isHost: v.boolean(),
  isReady: v.boolean(),
  isAway: v.boolean(),
});

const waitingRoom: v.GenericSchema<unknown, WaitingRoom> = v.strictObject({
  seats: v.pipe(v.array(v.nullable(person)), v.length(MAX_PLAYERS)),
  canStart: v.boolean(),
});

const result: v.GenericSchema<unknown, Result> = v.strictObject({
  id,
  nickname,
  hero,
  outfit,
  damage: total,
  defeats: total,
  falls: total,
  care: total,
  coins,
});

const talkLine: v.GenericSchema<unknown, TalkLine> = v.strictObject({
  who: id,
  nickname,
  text: speech,
});

/** Why nobody entered: the code opens no room, the room has no place, or no room fits anymore. */
const refusal = v.picklist(["noRoom", "roomFull", "serverFull"]);

export type Refusal = v.InferOutput<typeof refusal>;

const serverMessage = v.variant("kind", [
  /** The ticket belongs to this person only: with it they take their place back. */
  v.strictObject({ kind: v.literal("welcome"), room: roomCode, ticket, you: id }),
  v.strictObject({ kind: v.literal("refused"), reason: refusal }),
  v.strictObject({ kind: v.literal("waiting"), room: waitingRoom }),
  v.strictObject({ kind: v.literal("pong"), sequence: total }),
  /** The first one tells that the match started. */
  v.strictObject({ kind: v.literal("state"), state: matchState }),
  /** The match was won, and this is what each one did. */
  v.strictObject({ kind: v.literal("won"), results: listOf(result, MAX_PLAYERS) }),
  /** The last lines of the chat, after each welcome. Who plays alone has no chat and never hears this. */
  v.strictObject({ kind: v.literal("talk"), lines: listOf(talkLine, MAX_TALK_LINES) }),
  v.strictObject({ kind: v.literal("said"), line: talkLine }),
  /** This person said too much in a short time, and nobody heard the last line. */
  v.strictObject({ kind: v.literal("hushed") }),
  /** All the coins of this person, when they enter and each time that they receive more. */
  v.strictObject({ kind: v.literal("coins"), coins }),
]);

export type ServerMessage = v.InferOutput<typeof serverMessage>;

export type Welcome = Extract<ServerMessage, { kind: "welcome" }>;

/** Everything about the chat of the room. */
export type TalkNews = Extract<ServerMessage, { kind: "talk" | "said" | "hushed" }>;

/** Null when it is not a message of the game. */
export const readServerMessage = createReader(serverMessage, MAX_SERVER_MESSAGE);
