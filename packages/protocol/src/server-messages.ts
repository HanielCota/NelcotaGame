import { Decoder, Encoder } from "@msgpack/msgpack";
import type {
  Barrier,
  BossKind,
  BoundTree,
  Called,
  Care,
  Dummy,
  Enemy,
  Finale,
  Heart,
  HeroKind,
  Hope,
  LeafForm,
  MatchEvent,
  Mine,
  OutfitName,
  PaperBody,
  Phase,
  Player,
  Rite,
  Rock,
  Seal,
  Tally,
  Want,
} from "@nelcota/game";
import { BOSSES, FINALE_STAGES, FLIGHTS, LEAF_STAGES, PHASES, ROCK, WANTS } from "@nelcota/game";
import * as v from "valibot";

import { action, enemyAction } from "./match/actions";
import { called, MAX_THINGS } from "./match/called";
import { bossKind, matchEvent } from "./match/events";
import { storm } from "./match/storm";
import { hero, nickname, roomCode, speech, ticket } from "./page-messages";
import { createReader } from "./read-message";
import {
  ailment,
  amount,
  coins,
  drinks,
  foeHealth,
  gifts,
  id,
  levels,
  listOf,
  outfit,
  place,
  point,
  rebirths,
  steps,
  total,
} from "./values";

/** Small groups play together. */
export const MAX_PLAYERS = 4;

/** The match runs 60 steps per second, and the state goes 20 times per second. */
export const STEPS_PER_STATE = 3;

const MAX_SERVER_MESSAGE = 256_000;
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
  | "form"
  | "paper"
  | "storm"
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

/** What most enemies have most of the time. It never travels, and the page fills in what is missing. */
export const AT_REST = {
  height: 0,
  isAngry: false,
  part: 1,
  chillSteps: 0,
  bleedSteps: 0,
  burnSteps: 0,
  blazeSteps: 0,
  slowSteps: 0,
  seal: null,
} as const satisfies Partial<SeenEnemy>;

/** An enemy as it travels. What is missing is at rest. */
export type SentEnemy = Omit<SeenEnemy, keyof typeof AT_REST> & {
  readonly [Key in keyof typeof AT_REST]?: SeenEnemy[Key] | undefined;
};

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
  readonly rocks: readonly Rock[];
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

/** A state as it travels, before the page reads it. */
export type SentState = Omit<MatchState, "enemies"> & { readonly enemies: readonly SentEnemy[] };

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
  v.strictObject({ owner: v.nullable(id), health: amount, steps }),
);

/** What the swordsman of the leaves holds. Null for everybody else. */
const form: v.GenericSchema<unknown, LeafForm | null> = v.nullable(
  v.strictObject({
    stage: v.picklist(LEAF_STAGES),
    steps,
    cut: v.strictObject({ next: v.picklist([0, 1, 2, 3]), steps }),
    flashes: steps,
    flashSteps: steps,
    calmSteps: steps,
    resting: v.strictObject({ whirlwind: steps, dash: steps }),
    guardWait: steps,
    guardSteps: steps,
    deflectWait: steps,
    image: v.nullable(v.strictObject({ ...place, heading: amount, steps })),
    arena: v.nullable(v.strictObject(place)),
  }),
);

/** What only the paper angel has. Null for everybody else. */
const paper: v.GenericSchema<unknown, PaperBody | null> = v.nullable(
  v.strictObject({
    flight: v.picklist(FLIGHTS),
    floor: point,
    torn: amount,
    rebuildWait: steps,
    oceanSteps: steps,
  }),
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
    form: steps,
    clones: steps,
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
  form,
  paper,
  storm,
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
  form,
  paper,
  storm,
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
  height: v.optional(amount, AT_REST.height),
  heading: amount,
  health: foeHealth,
  isAngry: v.optional(v.boolean(), AT_REST.isAngry),
  part: v.optional(v.picklist([1, 2, 3]), AT_REST.part),
  chillSteps: v.optional(steps, AT_REST.chillSteps),
  bleedSteps: v.optional(steps, AT_REST.bleedSteps),
  burnSteps: v.optional(steps, AT_REST.burnSteps),
  blazeSteps: v.optional(steps, AT_REST.blazeSteps),
  slowSteps: v.optional(steps, AT_REST.slowSteps),
  seal: v.optional(v.nullable(seal), AT_REST.seal),
  action: enemyAction,
});

const heart: v.GenericSchema<unknown, Heart> = v.strictObject({ id, ...place, steps });

const mine: v.GenericSchema<unknown, Mine> = v.strictObject({
  id,
  foe: id,
  ...place,
  steps,
  fuseSteps: v.nullable(steps),
});

const rock: v.GenericSchema<unknown, Rock> = v.strictObject({
  id,
  foe: id,
  ...place,
  radius: amount,
  steps,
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
  ...called,
  mines: listOf(mine, MAX_THINGS),
  rocks: listOf(rock, ROCK.most),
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
  /**
   * The ticket belongs to this person only: with it they take their place back. The number is of the
   * match that is played or waited for, so who was away during the end of one knows that it is over.
   */
  v.strictObject({ kind: v.literal("welcome"), room: roomCode, ticket, you: id, match: total }),
  v.strictObject({ kind: v.literal("refused"), reason: refusal }),
  v.strictObject({ kind: v.literal("waiting"), match: total, room: waitingRoom }),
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

/** What the server says. Only the state is smaller than what the page reads from it. */
export type SentMessage =
  Exclude<ServerMessage, { kind: "state" }> | { readonly kind: "state"; readonly state: SentState };

export type Welcome = Extract<ServerMessage, { kind: "welcome" }>;

/** Everything about the chat of the room. */
export type TalkNews = Extract<ServerMessage, { kind: "talk" | "said" | "hushed" }>;

/** Null when it is not a message of the game. */
const readText = createReader(serverMessage, MAX_SERVER_MESSAGE);

/** Only the high-frequency states use this format. Commands and older clients remain JSON. */
export const STATE_FORMAT = "msgpack-v1";
const encoder = new Encoder({ ignoreUndefined: true });
const decoder = new Decoder({
  maxStrLength: MAX_SERVER_MESSAGE,
  maxBinLength: 0,
  maxExtLength: 0,
  maxMapLength: 512,
  maxArrayLength: 8192,
});

export function writeServerMessage(message: object, packed: boolean): string | Uint8Array {
  if (packed && "kind" in message && message.kind === "state") {
    const bytes = encoder.encode(message);

    if (bytes.byteLength <= MAX_SERVER_MESSAGE) {
      return bytes;
    }
  }

  return JSON.stringify(message);
}

export function readServerMessage(message: unknown): ServerMessage | null {
  if (typeof message === "string") {
    return readText(message);
  }

  if (
    !(message instanceof ArrayBuffer) ||
    message.byteLength === 0 ||
    message.byteLength > MAX_SERVER_MESSAGE
  ) {
    return null;
  }

  try {
    const result = v.safeParse(serverMessage, decoder.decode(message), { abortEarly: true });

    return result.success && result.output.kind === "state" ? result.output : null;
  } catch {
    return null;
  }
}
