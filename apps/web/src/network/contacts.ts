import {
  type Call,
  type Contact,
  type ContactsProblem,
  type ContactsRequest,
  readContactsNews,
} from "@nelcota/protocol";

import { openSteadySocket, type SteadySocket } from "./steady-socket";

const ANSWER_MS = 10_000;
const LONGEST_WAIT_MS = 30_000; // the game works without it, so it may knock slowly

/** The server did not answer, so nobody knows if it was done. */
export type AskProblem = ContactsProblem | "unreachable";

/** What the page does when something changes. */
export interface ContactsListener {
  onContacts: (contacts: readonly Contact[]) => void;
  /** Every friend who calls to a room now, from the first to the last. */
  onCalls: (calls: readonly Call[]) => void;
  /** The connection fell, or did not open. It is already trying again. */
  onTrouble: (revoked: boolean) => void;
}

export interface ContactsLine {
  /** Null when the server did it. */
  ask: (request: ContactsRequest) => Promise<AskProblem | null>;
  leave: () => void;
}

/** What the server tells about the friends of who is signed in, for as long as the page is open. */
class ContactsConnection implements ContactsLine {
  private readonly listener: ContactsListener;
  private readonly socket: SteadySocket;
  /** Takes away everything that listens to the socket. */
  private readonly hold = new AbortController();
  /** The server answers in the order of the requests. */
  private asked: ((problem: AskProblem | null) => void)[] = [];

  constructor(address: string, listener: ContactsListener) {
    this.listener = listener;
    this.socket = openSteadySocket(address, LONGEST_WAIT_MS);
    this.listen();
  }

  async ask(request: ContactsRequest): Promise<AskProblem | null> {
    if (this.socket.readyState !== WebSocket.OPEN) {
      return "unreachable";
    }

    // A dropped or failed send has no reply. Never reserve another request's answer for it.
    if (!this.socket.send(JSON.stringify(request))) {
      return "unreachable";
    }

    const { promise, resolve } = Promise.withResolvers<AskProblem | null>();
    // Without an answer the connection is gone, even if nobody said so.
    const timer = setTimeout(() => {
      this.forget();
      this.socket.reconnect();
    }, ANSWER_MS);

    this.asked.push(resolve);

    try {
      return await promise;
    } finally {
      clearTimeout(timer);
    }
  }

  leave(): void {
    this.hold.abort();
    this.socket.close();
    this.forget();
  }

  private listen(): void {
    const { signal } = this.hold;

    this.socket.addEventListener(
      "message",
      ({ data: text }) => {
        this.hear(text);
      },
      { signal },
    );
    this.socket.addEventListener(
      "close",
      ({ code }) => {
        this.forget();
        this.listener.onTrouble(code === 1008);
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
        this.listener.onContacts(news.contacts);
        break;
      case "calls":
        this.listener.onCalls(news.calls);
        break;
      case "answered":
        this.asked.shift()?.(news.problem);
        break;
    }
  }

  /** Nobody answers what was asked to a connection that is gone. */
  private forget(): void {
    for (const resolve of this.asked.splice(0)) {
      resolve("unreachable");
    }
  }
}

export function connectToContacts(address: string, listener: ContactsListener): ContactsLine {
  return new ContactsConnection(address, listener);
}
