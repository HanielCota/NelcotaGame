import { type ContactsProblem, MAX_CONTACTS } from "@nelcota/protocol";
import { and, count, eq, or, sql } from "drizzle-orm";

import type { AccountsDatabase } from "../accounts/database";
import { user } from "../accounts/tables";
import { friendship } from "./tables";

/** How one person sees the friendship with another. */
export interface Friendship {
  /** The other person. */
  readonly id: string;
  readonly name: string;
  readonly username: string;
  readonly isAccepted: boolean;
  /** This person asked, and not the other. */
  readonly isAsker: boolean;
}

type Asked = { who: string } | { problem: ContactsProblem };

/** Who is a friend of whom. Every question is about one person, and never about everybody. */
export interface Friendships {
  /** It is asked again each time that a friend moves, so it is kept until `close`. */
  list: (me: string) => readonly Friendship[];
  /** This person left the game, so their list is not kept anymore. */
  close: (me: string) => void;
  /** The account of this person changed or ended, so every list with them has to be read again. */
  renew: (who: string) => void;
  areFriends: (me: string, who: string) => boolean;
  /** Asks who has this username, or accepts who already asked first. Tells who it was. */
  ask: (me: string, username: string) => Asked;
  /** False when this person was not asking. */
  accept: (me: string, who: string) => boolean;
  remove: (me: string, who: string) => void;
}

type Queries = Pick<AccountsDatabase, "select" | "insert" | "update">;

function sortPair(me: string, who: string): [string, string] {
  return me < who ? [me, who] : [who, me];
}

function samePair(me: string, who: string) {
  const [firstId, secondId] = sortPair(me, who);

  return and(eq(friendship.firstId, firstId), eq(friendship.secondId, secondId));
}

/** Finds the lines where a person is on one of the sides, which each has its own index. */
function prepareSide(
  database: AccountsDatabase,
  side: "firstId" | "secondId",
): (me: string) => Friendship[] {
  const other = side === "firstId" ? friendship.secondId : friendship.firstId;
  const lines = database
    .select({
      id: user.id,
      name: user.name,
      username: user.username,
      isAccepted: friendship.isAccepted,
      askerId: friendship.askerId,
    })
    .from(friendship)
    .innerJoin(user, eq(user.id, other))
    .where(eq(friendship[side], sql.placeholder("me")))
    .limit(MAX_CONTACTS)
    .prepare();

  return (me) =>
    lines.all({ me }).map(({ askerId, ...line }) => ({ ...line, isAsker: askerId === me }));
}

function isFull(database: Queries, person: string): boolean {
  const lines = database
    .select({ count: count() })
    .from(friendship)
    .where(or(eq(friendship.firstId, person), eq(friendship.secondId, person)))
    .get();

  return (lines?.count ?? 0) >= MAX_CONTACTS;
}

function acceptAsker(database: Queries, me: string, who: string): boolean {
  const accepted = database
    .update(friendship)
    .set({ isAccepted: true })
    .where(and(samePair(me, who), eq(friendship.askerId, who)))
    .returning({ askerId: friendship.askerId })
    .all();

  return accepted.length > 0;
}

/** Why there is no place for another line between these two. */
function findFull(database: Queries, me: string, who: string): ContactsProblem | null {
  if (isFull(database, me)) {
    return "listFull";
  }

  return isFull(database, who) ? "theirListFull" : null;
}

/** Between two people who have no line yet. */
function insertAsk(database: Queries, me: string, who: string): ContactsProblem | null {
  const problem = findFull(database, me, who);

  if (problem !== null) {
    return problem;
  }

  const [firstId, secondId] = sortPair(me, who);

  database.insert(friendship).values({ firstId, secondId, askerId: me }).run();

  return null;
}

function ask(database: Queries, me: string, username: string): Asked {
  const who = database
    .select({ id: user.id })
    .from(user)
    .where(eq(user.username, username.toLowerCase()))
    .get()?.id;

  if (who === undefined) {
    return { problem: "noAccount" };
  }

  if (who === me) {
    return { problem: "yourself" };
  }

  const known = database.select().from(friendship).where(samePair(me, who)).get();

  if (known?.isAccepted === true) {
    return { problem: "alreadyFriends" };
  }

  if (known?.askerId === me) {
    return { problem: "alreadyAsked" };
  }

  // Both asked, so both want it.
  if (known !== undefined) {
    acceptAsker(database, me, who);

    return { who };
  }

  const problem = insertAsk(database, me, who);

  return problem === null ? { who } : { problem };
}

export function createFriendships(database: AccountsDatabase): Friendships {
  const findAsFirst = prepareSide(database, "firstId");
  const findAsSecond = prepareSide(database, "secondId");
  /** Only of who has the game open. Whatever changes one of them takes it away. */
  const kept = new Map<string, readonly Friendship[]>();

  function forgetPair(me: string, who: string): void {
    kept.delete(me);
    kept.delete(who);
  }

  return {
    list(me) {
      const known = kept.get(me) ?? [...findAsFirst(me), ...findAsSecond(me)];

      kept.set(me, known);

      return known;
    },
    close(me) {
      kept.delete(me);
    },
    renew(who) {
      kept.delete(who);

      for (const [me, friends] of kept) {
        if (friends.some(({ id }) => id === who)) {
          kept.delete(me);
        }
      }
    },
    areFriends: (me, who) =>
      database
        .select({ isAccepted: friendship.isAccepted })
        .from(friendship)
        .where(samePair(me, who))
        .get()?.isAccepted === true,
    ask(me, username) {
      const asked = database.transaction((transaction) => ask(transaction, me, username), {
        behavior: "immediate", // nobody writes between what it reads and what it writes
      });

      if ("who" in asked) {
        forgetPair(me, asked.who);
      }

      return asked;
    },
    accept(me, who) {
      const isAccepted = acceptAsker(database, me, who);

      forgetPair(me, who);

      return isAccepted;
    },
    remove(me, who) {
      database.delete(friendship).where(samePair(me, who)).run();
      forgetPair(me, who);
    },
  };
}
