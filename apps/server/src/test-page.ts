import { MATCH_PATH, readServerMessage, type ServerMessage } from "@nelcota/protocol";

import { signedInAs } from "./test-players";

/** Bun lets a program say which page it comes from, but the types of the browser win over its own. */
function openSocket(address: string, headers: Record<string, string>): Bun.WebSocket {
  // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion -- the reason above
  const Socket = WebSocket as unknown as new (
    url: string,
    options: Bun.WebSocketOptions,
  ) => Bun.WebSocket;

  return new Socket(address, { headers });
}

interface PageOptions {
  origin?: string;
  /** Empty for who is signed out. */
  cookie?: string;
}

/** For the tests: a page of the game, without the game. */
export class TestPage implements AsyncDisposable {
  private readonly socket: Bun.WebSocket;
  private readonly received: ServerMessage[] = [];
  readonly closed: Promise<number>;

  constructor(
    server: URL,
    { origin = "http://127.0.0.1:4180", cookie = signedInAs("Ana") }: PageOptions = {},
  ) {
    this.socket = openSocket(new URL(MATCH_PATH, server).href.replace("http", "ws"), {
      origin,
      cookie,
    });
    this.closed = new Promise((resolve) => {
      this.socket.addEventListener("close", ({ code }) => {
        resolve(code);
      });
    });
    this.socket.addEventListener("message", ({ data: text }) => {
      const message = readServerMessage(String(text));

      if (message !== null) {
        this.received.push(message);
      }
    });
  }

  async send(message: unknown): Promise<void> {
    await this.wait(() => this.socket.readyState === WebSocket.OPEN);
    this.socket.send(typeof message === "string" ? message : JSON.stringify(message));
  }

  async next<Kind extends ServerMessage["kind"]>(
    kind: Kind,
  ): Promise<Extract<ServerMessage, { kind: Kind }>> {
    const isWanted = (message: ServerMessage): message is Extract<ServerMessage, { kind: Kind }> =>
      message.kind === kind;

    await this.wait(() => this.received.some(isWanted));

    const message = this.received.find(isWanted);

    if (message === undefined) {
      throw new Error(`No message of the kind "${kind}" arrived.`);
    }

    this.received.splice(0, this.received.indexOf(message) + 1);

    return message;
  }

  /** Reads the messages of this kind until one of them is the wanted one. */
  async until<Kind extends ServerMessage["kind"]>(
    kind: Kind,
    isWanted: (message: Extract<ServerMessage, { kind: Kind }>) => boolean,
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

  private async wait(isDone: () => boolean, deadline = Date.now() + 4000): Promise<void> {
    if (isDone()) {
      return;
    }

    if (Date.now() > deadline) {
      throw new Error("The server took too long.");
    }

    await Bun.sleep(5);
    await this.wait(isDone, deadline);
  }
}
