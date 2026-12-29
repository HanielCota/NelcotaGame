import { afterEach, describe, expect, test } from "bun:test";

import {
  type PageMessage,
  readPageMessage,
  type Refusal,
  type ServerMessage,
} from "@nelcota/protocol";

import { type Connection, connectToRoom } from "./connection";

type Socket = Bun.ServerWebSocket;

const TICKET = "7c0f3f0e-3c52-4b0f-9a49-0b8a3d3c6a11";
const WELCOME: ServerMessage = {
  kind: "welcome",
  room: "ABCDEFGH",
  ticket: TICKET,
  you: "player-1",
};

let server: Bun.Server<undefined> | undefined;
let connection: Connection | undefined;

afterEach(async () => {
  connection?.leave();
  await server?.stop(true);
});

type Answer = (socket: Socket) => void;

/** What the pages said to the server of the test. */
let heard: (PageMessage | null)[] = [];

/** A small server that gives these answers, one for each message of the page. */
function answerWith(...answers: Answer[]): string {
  heard = [];
  server = Bun.serve({
    port: 0,
    hostname: "127.0.0.1",
    fetch: (request, listener) =>
      listener.upgrade(request) ? undefined : new Response(null, { status: 400 }),
    websocket: {
      message(socket, text) {
        heard.push(readPageMessage(String(text)));
        answers.shift()?.(socket);
      },
    },
  });

  return server.url.href.replace("http", "ws");
}

function say(socket: Socket, message: ServerMessage): void {
  socket.send(JSON.stringify(message));
}

const refuse =
  (reason: Refusal): Answer =>
  (socket) => {
    say(socket, { kind: "refused", reason });
  };

const welcomeAndFall: Answer = (socket) => {
  say(socket, WELCOME);
  socket.terminate();
};

/** Enters a room and writes down everything that the connection tells, until it says this. */
async function listenUntil(address: string, last: string): Promise<string[]> {
  const told: string[] = [];

  await new Promise<void>((resolve) => {
    function tell(what: string): void {
      told.push(what);

      if (what === last) {
        resolve();
      }
    }

    connection = connectToRoom(
      address,
      { room: null, place: "ranch" },
      {
        onWelcome({ you }) {
          tell(`welcome ${you}`);
        },
        onWaiting() {
          tell("waiting");
        },
        onState() {
          tell("state");
        },
        onTrouble() {
          tell("trouble");
        },
        onEnd(ending) {
          tell(`end ${ending}`);
        },
      },
    );
  });

  return told;
}

test("the page comes back by itself, with the room and the ticket that it received", async () => {
  const address = answerWith(welcomeAndFall, (socket) => {
    say(socket, { ...WELCOME, you: "player-2" });
  });

  expect(await listenUntil(address, "welcome player-2")).toEqual([
    "welcome player-1",
    "trouble",
    "welcome player-2",
  ]);
  expect(heard).toEqual([
    { kind: "join", room: null, ticket: null, place: "ranch" },
    { kind: "join", room: "ABCDEFGH", ticket: TICKET, place: "ranch" },
  ]);
});

describe("the connection ends", () => {
  test("when the room has no place", async () => {
    const address = answerWith(refuse("roomFull"));

    expect(await listenUntil(address, "end roomFull")).toEqual(["end roomFull"]);
  });

  test("when the room is gone after coming back", async () => {
    const address = answerWith(welcomeAndFall, refuse("noRoom"));

    expect(await listenUntil(address, "end lost")).toEqual([
      "welcome player-1",
      "trouble",
      "end lost",
    ]);
  });

  test("when there is no server", async () => {
    const address = answerWith();

    await server?.stop(true);

    expect(await listenUntil(address, "end unreachable")).toEqual(["end unreachable"]);
  });

  test("when the server says what the page does not understand", async () => {
    const address = answerWith((socket) => {
      socket.send(`{"kind":"state","state":{"step":-1}}`);
    });

    expect(await listenUntil(address, "end lost")).toEqual(["end lost"]);
  });

  test("when the server accepts it and says nothing", async () => {
    const address = answerWith();

    expect(await listenUntil(address, "end unreachable")).toEqual(["end unreachable"]);
  }, 10_000);
});
