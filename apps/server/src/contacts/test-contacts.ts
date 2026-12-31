import {
  type Call,
  type Contact,
  CONTACTS_PATH,
  type ContactsNews,
  type ContactsProblem,
  type ContactsRequest,
  readContactsNews,
} from "@nelcota/protocol";

import type { TestServer, TestVisitor } from "../accounts/test-accounts";
import { type PageOptions, TestLine } from "../test-page";

/** For the tests: what a page hears about the friends of somebody. */
export class TestContacts extends TestLine<ContactsNews> {
  constructor(server: URL, options?: PageOptions) {
    super(server, { path: CONTACTS_PATH, read: readContactsNews }, options);
  }

  async ask(request: ContactsRequest): Promise<ContactsProblem | null> {
    await this.send(request);

    return (await this.next("answered")).problem;
  }

  /** Waits for a list where these are the names and the states, in any order. */
  async see(wanted: Readonly<Record<string, Contact["state"]>>): Promise<Contact[]> {
    let seen: Contact[] = [];

    await this.until("contacts", ({ contacts }) => {
      seen = contacts;

      return Bun.deepEquals(
        Object.fromEntries(contacts.map(({ name, state }) => [name, state])),
        wanted,
      );
    });

    return seen;
  }

  /** Waits until this many friends call. */
  async hear(count: number): Promise<Call[]> {
    let heard: Call[] = [];

    await this.until("calls", ({ calls }) => {
      heard = calls;

      return calls.length === count;
    });

    return heard;
  }
}

/** What finds each person in the lists of the others, which are in the order of the database. */
export function idOf(contacts: readonly Contact[], name: string): string {
  const contact = contacts.find((one) => one.name === name);

  if (contact === undefined) {
    throw new Error(`Nobody in the list has the name "${name}".`);
  }

  return contact.id;
}

/** Two pages of people who are friends, with the id of each one for the other. */
export async function befriend(
  server: TestServer,
  one: TestVisitor,
  other: TestVisitor,
): Promise<{ ana: TestContacts; bia: TestContacts; anaId: string; biaId: string }> {
  const ana = new TestContacts(server.url, one);
  const bia = new TestContacts(server.url, other);

  await Promise.all([ana.see({}), bia.see({})]);
  await ana.ask({ kind: "add", username: "Bia" });

  const anaId = idOf(await bia.see({ Ana: "asking" }), "Ana");

  await bia.ask({ kind: "accept", who: anaId });
  await bia.see({ Ana: "online" });

  return { ana, bia, anaId, biaId: idOf(await ana.see({ Bia: "online" }), "Bia") };
}
