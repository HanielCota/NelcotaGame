import type { Contact, ContactsNews, ContactsProblem, ContactsRequest } from "@nelcota/protocol";

import { createAttemptLimit } from "../pace";
import type { Room } from "../rooms/room";
import { Calls } from "./calls";
import type { Friendship, Friendships } from "./friendships";

/** Somebody may have the game open in more than one place, but nobody needs this many. */
const MOST_LINES_EACH = 5;

/** What reaches another person: asking for a friendship, and calling to a room. */
const ATTEMPTS = { most: 40, milliseconds: 5 * 60 * 1000 };

/** The way to one page of somebody. */
export interface ContactLink {
  send: (news: ContactsNews) => void;
}

/** Somebody who has the game open. */
interface Present {
  readonly links: Set<ContactLink>;
  /** Everybody in the last list that they received. After an account ends, only this knows its friends. */
  seen: ReadonlySet<string>;
}

type Place = Extract<Contact["state"], "online" | "gathering" | "playing">;

/** What the friends of somebody may know about the room where they are. */
type MeetingPlace = Pick<Room, "code" | "expects" | "isFull" | "isPlaying">;

interface Parts {
  friendships: Friendships;
  /** The room where each person is connected now. */
  findRooms: () => ReadonlyMap<string, MeetingPlace>;
  readClock: () => number;
}

function placeOf(room: MeetingPlace | undefined): Place {
  if (room === undefined) {
    return "online";
  }

  return room.isPlaying ? "playing" : "gathering";
}

/** Who has the game open, what each one knows about their friends, and the calls between them. */
export class Contacts {
  private readonly friendships: Friendships;
  private readonly findRooms: Parts["findRooms"];
  private readonly mayDisturb: (who: string) => boolean;
  private readonly present = new Map<string, Present>();
  private readonly calls = new Calls();
  /** Where everybody was when their friends were last told. */
  private places: ReadonlyMap<string, Place> = new Map();

  constructor({ friendships, findRooms, readClock }: Parts) {
    this.friendships = friendships;
    this.findRooms = findRooms;
    this.mayDisturb = createAttemptLimit(ATTEMPTS, readClock);
  }

  /** False when this person has too many pages open. */
  enter(who: string, link: ContactLink): boolean {
    const person = this.present.get(who) ?? { links: new Set(), seen: new Set() };

    if (person.links.size >= MOST_LINES_EACH) {
      return false;
    }

    person.links.add(link);
    this.present.set(who, person);
    this.tell(who);
    this.tellCalls(who);

    return true;
  }

  leave(who: string, link: ContactLink): void {
    const person = this.present.get(who);

    person?.links.delete(link);

    if (person?.links.size === 0) {
      this.present.delete(who);
      this.friendships.close(who);
    }
  }

  /** Null when it did what this person asked. */
  answer(me: string, request: ContactsRequest): ContactsProblem | null {
    switch (request.kind) {
      case "add":
        return this.add(me, request.username);
      case "accept":
        if (!this.friendships.accept(me, request.who)) {
          return "gone";
        }

        this.tellBoth(me, request.who);

        return null;
      case "remove":
        this.friendships.remove(me, request.who);
        this.tellBoth(me, request.who);
        this.endCall(me, request.who);
        this.endCall(request.who, me);

        return null;
      case "invite":
        return this.invite(me, request.who);
      case "dismiss":
        this.endCall(request.who, me);

        return null;
      case "rename":
        this.tellWhoKnows(new Set([me]));

        return null;
    }
  }

  /**
   * Tells the friends of everybody who arrived, left, or went to another place since the last time,
   * and ends the calls that are not worth anything anymore.
   */
  advance(): void {
    const rooms = this.findRooms();
    const places = new Map([...this.present.keys()].map((id) => [id, placeOf(rooms.get(id))]));
    const moved = new Set(
      [...places.keys(), ...this.places.keys()].filter(
        (id) => places.get(id) !== this.places.get(id),
      ),
    );

    this.places = places;

    if (moved.size > 0) {
      this.tellWhoKnows(moved);
    }

    for (const who of this.calls.endOld(rooms)) {
      this.tellCalls(who);
    }
  }

  private add(me: string, username: string): ContactsProblem | null {
    if (!this.mayDisturb(me)) {
      return "tooMany";
    }

    const asked = this.friendships.ask(me, username);

    if ("problem" in asked) {
      return asked.problem;
    }

    this.tellBoth(me, asked.who);

    return null;
  }

  private invite(me: string, who: string): ContactsProblem | null {
    if (!this.friendships.areFriends(me, who)) {
      return "gone";
    }

    const rooms = this.findRooms();
    const room = rooms.get(me);

    if (!this.present.has(who)) {
      return "offline";
    }

    if (room === undefined) {
      return "noRoom";
    }

    if (rooms.get(who) === room) {
      return "alreadyHere";
    }

    if (room.isFull) {
      return "roomFull";
    }

    if (!this.mayDisturb(me)) {
      return "tooMany";
    }

    this.calls.add(me, who, room);
    this.tellCalls(who);

    return null;
  }

  private endCall(from: string, who: string): void {
    if (this.calls.end(from, who)) {
      this.tellCalls(who);
    }
  }

  private tellCalls(who: string): void {
    const calls = this.calls.list(who);

    for (const link of this.present.get(who)?.links ?? []) {
      link.send({ kind: "calls", calls });
    }
  }

  private tellBoth(one: string, other: string): void {
    this.tell(one);
    this.tell(other);
  }

  private tellWhoKnows(people: ReadonlySet<string>): void {
    for (const [id, { seen }] of this.present) {
      if (!people.isDisjointFrom(seen)) {
        this.tell(id);
      }
    }
  }

  private tell(who: string): void {
    const person = this.present.get(who);

    if (person === undefined) {
      return;
    }

    const contacts = this.friendships.list(who).map((friendship) => this.describe(friendship));

    person.seen = new Set(contacts.map(({ id }) => id));

    for (const link of person.links) {
      link.send({ kind: "contacts", contacts });
    }
  }

  /** Only who accepted lets the other know where they are. */
  private describe({ id, name, username, isAccepted, isAsker }: Friendship): Contact {
    const contact = { id, name, username };

    if (!isAccepted) {
      return { ...contact, state: isAsker ? "asked" : "asking" };
    }

    return { ...contact, state: this.places.get(id) ?? "offline" };
  }
}
