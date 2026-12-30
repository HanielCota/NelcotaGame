import {
  type Contact,
  type ContactsProblem,
  type ContactsRequest,
  readContactsNews,
} from "@nelcota/protocol";

import { waitBefore } from "./wait-before";

const ANSWER_MS = 10_000;
const LONGEST_WAIT_MS = 30_000; // the game works without it, so it may knock slowly

/** The server did not answer, so nobody knows if it was done. */
export type AskProblem = ContactsProblem | "unreachable";

/** What the page does when something changes. */
export interface ContactsListener {
  onContacts: (contacts: readonly Contact[]) => void;
  /** A friend calls to a room. */
  onInvited: (from: string, room: string) => void;
  /** The connection fell, or did not open. It is already trying again. */
  onTrouble: () => void;
}

export interface ContactsLine {
  /** Null when the server did it. */
  ask: (request: ContactsRequest) => Promise<AskProblem | null>;
  leave: () => void;
}

/** What the server tells about the friends of who is signed in, for as long as the page is open. */
class ContactsConnection implements ContactsLine {
  private readonly address: string;
  private readonly listener: ContactsListener;
  private socket: WebSocket | null = null;
  /** Takes away everything that listens to the socket of now. */
  private hold = new AbortController();
  private retry: Timer | undefined;
  private attempt = 0;
  /** The server answers in the order of the requests. */
  private asked: ((problem: AskProblem | null) => void)[] = [];

  constructor(address: string, listener: ContactsListener) {
    this.address = address;
    this.listener = listener;
    this.open();
  }

  async ask(request: ContactsRequest): Promise<AskProblem | null> {
    if (this.socket?.readyState !== WebSocket.OPEN) {
      return "unreachable";
    }

    const { promise, resolve } = Promise.withResolvers<AskProblem | null>();
    // Without an answer the connection is gone, even if nobody said so.
    const timer = setTimeout(() => {
      this.lose();
    }, ANSWER_MS);

    this.asked.push(resolve);
    this.socket.send(JSON.stringify(request));

    try {
      return await promise;
    } finally {
      clearTimeout(timer);
    }
  }

  leave(): void {
    clearTimeout(this.retry);
    this.drop();
  }

  private open(): void {
    const socket = new WebSocket(this.address);
    const { signal } = this.hold;

    this.socket = socket;
    socket.addEventListener(
      "message",
      ({ data: text }) => {
        this.hear(text);
      },
      { signal },
    );
    socket.addEventListener(
      "close",
      () => {
        this.lose();
      },
      { signal },
    );
  }

  private hear(text: unknown): void {
    const news = typeof text === "string" ? readContactsNews(text) : null;

    if (news === null) {
      console.error("The server said something about friends that this page does not understand.");

      return;
    }

    switch (news.kind) {
      case "contacts":
        this.attempt = 0;
        this.listener.onContacts(news.contacts);
        break;
      case "invited":
        this.listener.onInvited(news.from, news.room);
        break;
      case "answered":
        this.asked.shift()?.(news.problem);
        break;
    }
  }

  private lose(): void {
    this.drop();
    this.listener.onTrouble();
    this.retry = setTimeout(
      () => {
        this.open();
      },
      waitBefore(this.attempt, LONGEST_WAIT_MS),
    );
    this.attempt += 1;
  }

  private drop(): void {
    this.hold.abort();
    this.hold = new AbortController();
    this.socket?.close();
    this.socket = null;

    for (const resolve of this.asked.splice(0)) {
      resolve("unreachable");
    }
  }
}

export function connectToContacts(address: string, listener: ContactsListener): ContactsLine {
  return new ContactsConnection(address, listener);
}
