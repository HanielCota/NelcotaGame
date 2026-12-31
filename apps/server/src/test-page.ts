import { expect } from "bun:test";

import { MATCH_PATH, readServerMessage, type ServerMessage } from "@nelcota/protocol";

import { signedInAs } from "./test-players";

const WAIT_MS = 4000;

/** Bun lets a program say which page it comes from, but the types of the browser win over its own. */
function openSocket(address: string, headers: Record<string, string>): Bun.WebSocket {
  // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion -- the reason above
  const Socket = WebSocket as unknown as new (
    url: string,
    options: Bun.WebSocketOptions,
  ) => Bun.WebSocket;

  return new Socket(address, { headers });
}

export interface PageOptions {
  origin?: string;
  /** Empty for who is signed out. */
  cookie?: string;
}

interface Channel<Message> {
  path: string;
  read: (text: string) => Message | null;
  readBinary?: (bytes: ArrayBuffer) => Message | null;
}

/** For the tests: one connection of a page, without the page. */
export class TestLine<Message extends { kind: string }> implements AsyncDisposable {
  private readonly socket: Bun.WebSocket;
  private received: Message[] = [];
  readonly closed: Promise<number>;

  constructor(
    server: URL,
    { path, read, readBinary }: Channel<Message>,
    { origin = "http://127.0.0.1:4180", cookie = signedInAs("Ana") }: PageOptions = {},
  ) {
    this.socket = openSocket(new URL(path, server).href.replace("http", "ws"), {
      origin,
      cookie,
    });
    this.socket.binaryType = "arraybuffer";
    this.closed = new Promise((resolve) => {
      this.socket.addEventListener("close", ({ code }) => {
        resolve(code);
      });
    });
    this.socket.addEventListener("message", ({ data: text }) => {
      const message =
        text instanceof ArrayBuffer ? (readBinary?.(text) ?? null) : read(String(text));

      if (message !== null) {
        this.received.push(message);
      }
    });
  }

  async send(message: unknown): Promise<void> {
    await this.wait(() => this.socket.readyState === WebSocket.OPEN);
    this.socket.send(typeof message === "string" ? message : JSON.stringify(message));
  }

  async next<Kind extends Message["kind"]>(kind: Kind): Promise<Extract<Message, { kind: Kind }>> {
    const isWanted = (message: Message): message is Extract<Message, { kind: Kind }> =>
      message.kind === kind;

    await this.wait(() => this.received.some(isWanted));

    const message = this.received.find(isWanted);

    if (message === undefined) {
      throw new Error(`No message of the kind "${kind}" arrived.`);
    }

    this.received = this.received.filter((one) => one !== message);

    return message;
  }

  /** Reads the messages of this kind until one of them is the wanted one. */
  async until<Kind extends Message["kind"]>(
    kind: Kind,
    isWanted: (message: Extract<Message, { kind: Kind }>) => boolean,
  ): Promise<void> {
    if (!isWanted(await this.next(kind))) {
      await this.until(kind, isWanted);
    }
  }

  /** Cuts the connection as a network does, without a goodbye. */
  cut(): void {
    this.socket.terminate();
  }

  /** Says goodbye, or ends with the code of another reason. */
  close(code = 1000): void {
    this.socket.close(code);
  }

  async [Symbol.asyncDispose](): Promise<void> {
    this.socket.terminate();
    await this.closed;
  }

  private async wait(isDone: () => boolean): Promise<void> {
    await expect
      .poll(isDone, { interval: 5, timeout: WAIT_MS, message: "The server took too long." })
      .toBe(true);
  }
}

/** For the tests: a page of the game, without the game. */
export class TestPage extends TestLine<ServerMessage> {
  constructor(server: URL, options?: PageOptions) {
    super(server, { path: MATCH_PATH, read: readServerMessage }, options);
  }
}
