import { afterEach, describe, expect, setSystemTime, test } from "bun:test";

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
  match: 0,
};

let server: Bun.Server<undefined> | undefined;
let connection: Connection | undefined;

afterEach(async () => {
  setSystemTime();
  connection?.leave();
  await server?.stop(true);
});

const GOODBYE = 1000;

type Answer = (socket: Socket) => void;

/** What the pages said to the server of the test. */
let heard: (PageMessage | null)[] = [];

/** The code of each connection that ended. */
let ended: number[] = [];

/** A small server that gives these answers, one for each message of the page. */
function answerWith(...answers: Answer[]): string {
  heard = [];
  ended = [];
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
      close(_, code) {
        ended.push(code);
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

async function waitFor(isDone: () => boolean): Promise<void> {
  if (isDone()) {
    return;
  }

  await Bun.sleep(10);
  await waitFor(isDone);
}

/** Enters a room and writes down everything that the connection tells, until it says this. */
async function listenUntil(address: string, last: string, onLast?: () => void): Promise<string[]> {
  const told: string[] = [];

  await new Promise<void>((resolve) => {
    function tell(what: string): void {
      told.push(what);

      if (what === last) {
        onLast?.();
        resolve();
      }
    }

    connection = connectToRoom(
      address,
      { room: null, place: "ranch", hero: "iceArcher", isAlone: false },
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
        onWon(results) {
          tell(`won ${results.map(({ nickname }) => nickname).join(", ")}`);
        },
        onCoins(coins) {
          tell(`coins ${coins}`);
        },
        onTalk(news) {
          tell(news.kind);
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

test("a revoked session ends the visit without trying the same ticket again", async () => {
  const address = answerWith((socket) => {
    say(socket, WELCOME);
    socket.close(1008);
  }, refuse("noRoom"));

  expect(await listenUntil(address, "end lost")).toEqual(["welcome player-1", "end lost"]);
  expect(heard).toHaveLength(1);
});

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
    { kind: "join", room: null, ticket: null, place: "ranch", hero: "iceArcher", isAlone: false },
    {
      kind: "join",
      room: "ABCDEFGH",
      ticket: TICKET,
      place: "ranch",
      hero: "iceArcher",
      isAlone: false,
    },
  ]);
});

test("what is said while the connection is down is lost, because it is already old", async () => {
  const address = answerWith(welcomeAndFall, (socket) => {
    say(socket, WELCOME);
  });

  await listenUntil(address, "trouble", () => {
    connection?.send({ kind: "ready", isReady: true });
  });
  await waitFor(() => heard.length === 2);
  await Bun.sleep(50);

  expect(heard.map((message) => message?.kind)).toEqual(["join", "join"]);
});

test("a silent connection is left without a goodbye, so the server keeps the place", async () => {
  const address = answerWith((socket) => {
    say(socket, WELCOME);
  });

  await listenUntil(address, "trouble");
  await Bun.sleep(100);

  expect(ended).toHaveLength(1);
  expect(ended).not.toContain(GOODBYE);
}, 10_000);

test("leaving says goodbye", async () => {
  const address = answerWith((socket) => {
    say(socket, WELCOME);
  });

  await listenUntil(address, "welcome player-1");
  connection?.leave();
  await Bun.sleep(100);

  expect(ended).toEqual([GOODBYE]);
});

test("a page that stopped for a while does not blame the connection", async () => {
  const address = answerWith((socket) => {
    say(socket, WELCOME);
    setTimeout(() => {
      setSystemTime(new Date(Date.now() + 60_000)); // only after the page heard the welcome
    }, 300);
    setTimeout(() => {
      say(socket, {
        kind: "waiting",
        match: 0,
        room: { seats: [null, null, null, null], canStart: false },
      });
    }, 1500);
  });

  expect(await listenUntil(address, "waiting")).toEqual(["welcome player-1", "waiting"]);
});

test("a message that the page does not understand is skipped, and nobody leaves", async () => {
  const address = answerWith((socket) => {
    say(socket, WELCOME);
    socket.send(`{"kind":"state","state":{"step":-1}}`);
    say(socket, {
      kind: "waiting",
      match: 0,
      room: { seats: [null, null, null, null], canStart: false },
    });
  });

  expect(await listenUntil(address, "waiting")).toEqual(["welcome player-1", "waiting"]);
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

  test("when the server accepts it and says nothing", async () => {
    const address = answerWith();

    expect(await listenUntil(address, "end unreachable")).toEqual(["end unreachable"]);
  }, 10_000);
});
