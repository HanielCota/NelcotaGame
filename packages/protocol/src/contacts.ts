import * as v from "valibot";

import { username } from "./accounts";
import { nickname, roomCode } from "./page-messages";
import { createReader } from "./read-message";
import { id, listOf } from "./values";

/** Where the server tells each person about their friends. */
export const CONTACTS_PATH = "/contacts";

/** The friends of one person, with who was asked and who is asking. */
export const MAX_CONTACTS = 100;

const MAX_REQUEST = 512;
const MAX_NEWS = 64_000;

const contact = v.strictObject({
  id,
  name: nickname,
  /** Tells apart two friends with the same name. */
  username,
  state: v.picklist([
    "asking", // wants to be a friend of this person
    "asked", // did not answer this person yet
    "offline",
    "online", // in the first screen, or in a match alone
    "gathering",
    "playing",
  ]),
});

/** A friend, or somebody who may become one. */
export type Contact = v.InferOutput<typeof contact>;

const call = v.strictObject({ from: id, room: roomCode });

/** A friend who waits for this person in a room. */
export type Call = v.InferOutput<typeof call>;

/** Who is asking comes from the connection, and never from here. */
const contactsRequest = v.variant("kind", [
  v.strictObject({ kind: v.literal("add"), username }),
  v.strictObject({ kind: v.literal("accept"), who: id }),
  /** Ends a friendship, refuses who is asking, or gives up of who was asked. */
  v.strictObject({ kind: v.literal("remove"), who: id }),
  /** Calls a friend to the room where this person is. */
  v.strictObject({ kind: v.literal("invite"), who: id }),
  /** Ends the call of a friend, without going to the room. */
  v.strictObject({ kind: v.literal("dismiss"), who: id }),
  /** The name or the username changed in the account, and the friends should see it. */
  v.strictObject({ kind: v.literal("rename") }),
]);

export type ContactsRequest = v.InferOutput<typeof contactsRequest>;

const contactsProblem = v.picklist([
  "noAccount",
  "yourself",
  "alreadyFriends",
  "alreadyAsked",
  "listFull",
  "theirListFull",
  /** This person is no longer in the list. */
  "gone",
  "offline",
  "noRoom",
  "roomFull",
  "alreadyHere",
  "tooMany",
]);

export type ContactsProblem = v.InferOutput<typeof contactsProblem>;

const contactsNews = v.variant("kind", [
  /** Everybody, each time that something changes. */
  v.strictObject({ kind: v.literal("contacts"), contacts: listOf(contact, MAX_CONTACTS) }),
  /** Every call that is still worth something, from the first to the last, each time that one changes. */
  v.strictObject({ kind: v.literal("calls"), calls: listOf(call, MAX_CONTACTS) }),
  /** One for each request, in the same order. Without a problem it worked. */
  v.strictObject({ kind: v.literal("answered"), problem: v.nullable(contactsProblem) }),
]);

export type ContactsNews = v.InferOutput<typeof contactsNews>;

/** Null when it is not a request about friends. */
export const readContactsRequest = createReader(contactsRequest, MAX_REQUEST);

/** Null when it is not something that the server says about friends. */
export const readContactsNews = createReader(contactsNews, MAX_NEWS);
