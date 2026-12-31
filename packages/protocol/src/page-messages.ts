import { type Command, HEROES, type PlaceName, WANTS } from "@nelcota/game";
import * as v from "valibot";

import { createReader } from "./read-message";
import { blessing, exactly, id, listOf, point, steps, total } from "./values";

/** The letters and numbers of the code of a room. None of them looks like another one. */
export const ROOM_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
export const ROOM_CODE_LENGTH = 8;

/** The part of the address of the page that invites somebody to a room. */
export const ROOM_PARAMETER = "sala";

/** Steps of the match in one message. A slow screen draws few pictures, with many steps in each. */
export const MAX_COMMANDS = 8;

/** What a page may send at once, in bytes. */
export const MAX_PAGE_MESSAGE = 4096;

const ROOM_CODE = new RegExp(`^[${ROOM_ALPHABET}]{${ROOM_CODE_LENGTH}}$`);

export const roomCode = v.pipe(v.string(), v.length(ROOM_CODE_LENGTH), v.regex(ROOM_CODE));

/** The code that somebody typed or received in an address. Null when no room could have it. */
export function readRoomCode(text: string): string | null {
  const code = text.trim().toUpperCase();

  return v.is(roomCode, code) ? code : null;
}

export const ticket = v.pipe(v.string(), v.uuid());

/** It has to fit under the map and over the head of somebody. */
export const MAX_NICKNAME = 14;

/** Letters of any language and numbers, with single spaces between the words. */
const NICKNAME = /^[\p{L}\p{N}._-]+(?: [\p{L}\p{N}._-]+)*$/u;

export const nickname = v.pipe(v.string(), v.maxLength(MAX_NICKNAME), v.regex(NICKNAME));

export const writtenNickname = v.pipe(
  v.string(),
  v.transform((text) => text.normalize("NFC").trim().replaceAll(/\s+/g, " ")),
  nickname,
);

/** The nickname that somebody typed, without the spaces that do not count. */
export function readNickname(text: unknown): string | null {
  const result = v.safeParse(writtenNickname, text);

  return result.success ? result.output : null;
}

/** What somebody says at once in the chat of a room. */
export const MAX_SPEECH = 120;

/** Something to see: a letter, a number, a sign or a drawing. */
const SEEN = /[\p{L}\p{N}\p{P}\p{S}]/u;

/** One line only, whatever was pasted. */
function toOneLine(text: string): string {
  return text
    .normalize("NFC")
    .replaceAll(/[\s\p{Cc}]+/gu, " ")
    .trim();
}

export const speech = v.pipe(
  v.string(),
  v.maxLength(MAX_SPEECH),
  v.regex(SEEN),
  v.check((text) => toOneLine(text) === text),
);

/** What somebody typed, ready to be said. Null when there is nothing in it, or too much. */
export function readSpeech(text: string): string | null {
  const said = toOneLine(text);

  return v.is(speech, said) ? said : null;
}

const placeName = exactly<PlaceName>()(
  v.picklist(["ranch", "crossroads", "bandstand", "lagoon", "marsh", "quarry", "stoneCircle"]),
);

export const hero = v.picklist(HEROES);

const command: v.GenericSchema<unknown, Command> = v.strictObject({
  walk: point,
  isSprinting: v.boolean(),
  target: v.nullable(point),
  lockedOn: v.nullable(id),
  wants: listOf(v.picklist(WANTS), WANTS.length),
});

/** What a page asks. It says what the person wants, and never where they are or who they hit. */
const pageMessage = v.variant("kind", [
  /** The first message. Without a room it opens a new one, and with a ticket it takes a place back. */
  v.strictObject({
    kind: v.literal("join"),
    room: v.nullable(roomCode),
    ticket: v.nullable(ticket),
    place: placeName,
    hero,
    /** Of a new room: nobody else enters it, and its match starts at once. */
    isAlone: v.boolean(),
  }),
  /** The name changed in the account, and the server reads it there again. */
  v.strictObject({ kind: v.literal("rename") }),
  v.strictObject({ kind: v.literal("ping"), sequence: total }),
  /** Before the match: this person chose who to play with. */
  v.strictObject({ kind: v.literal("choose"), hero }),
  /** Before the match: this person may be waited for, or not anymore. */
  v.strictObject({ kind: v.literal("ready"), isReady: v.boolean() }),
  /** Only the host starts the match, and only when nobody is missing. */
  v.strictObject({ kind: v.literal("start") }),
  /** For everybody of the room. Who says it comes from the connection. */
  v.strictObject({ kind: v.literal("say"), text: speech }),
  /** After the victory: the match ends, and everybody finds the others in the room again. */
  v.strictObject({ kind: v.literal("again") }),
  /**
   * One command for each step that the page guessed, in order, and the step of the match that it was
   * drawing: the server judges the blows by what the person was seeing.
   */
  v.strictObject({
    kind: v.literal("play"),
    seen: steps,
    commands: v.pipe(listOf(command, MAX_COMMANDS), v.minLength(1)),
  }),
  /** One of the blessings that the match offers to this person. */
  v.strictObject({ kind: v.literal("bless"), blessing }),
  /** Who is on the ground sees the match around this friend. Null for around their own body. */
  v.strictObject({ kind: v.literal("watch"), friend: v.nullable(id) }),
]);

export type PageMessage = v.InferOutput<typeof pageMessage>;

export type JoinMessage = Extract<PageMessage, { kind: "join" }>;

/** Null when it is not a message of the game. */
export const readPageMessage = createReader(pageMessage, MAX_PAGE_MESSAGE);
