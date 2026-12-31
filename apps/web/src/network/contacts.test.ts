import { afterEach, expect, test } from "bun:test";

import { type ContactsNews, type ContactsRequest, readContactsRequest } from "@nelcota/protocol";

import { connectToContacts, type ContactsLine } from "./contacts";

type Socket = Bun.ServerWebSocket;

const FRIEND = "friend-1";
const EMPTY: ContactsNews = { kind: "contacts", contacts: [] };

let server: Bun.Server<undefined> | undefined;
let line: ContactsLine | undefined;

afterEach(async () => {
  line?.leave();
  await server?.stop(true);
});

function say(socket: Socket, news: ContactsNews): void {
  socket.send(JSON.stringify(news));
}

interface Visit {
  /** What the page asked, in order. */
  asked: (ContactsRequest | null)[];
  /** Waits until the page knew its friends this many times. */
  untilKnown: (times: number) => Promise<void>;
  troubles: () => number;
}

/** Opens the line to a small server, which does this with each request. */
function visit(answer: (socket: Socket) => void): Visit {
  const asked: Visit["asked"] = [];
  const waiting: { times: number; resolve: () => void }[] = [];
  let known = 0;
  let troubles = 0;

  server = Bun.serve({
    port: 0,
    hostname: "127.0.0.1",
    fetch: (request, listener) =>
      listener.upgrade(request) ? undefined : new Response(null, { status: 400 }),
    websocket: {
      open(socket) {
        say(socket, EMPTY);
      },
      message(socket, text) {
        asked.push(readContactsRequest(String(text)));
        answer(socket);
      },
    },
  });
  line = connectToContacts(server.url.href.replace("http", "ws"), {
    onContacts() {
      known += 1;
      waiting.filter(({ times }) => known >= times).forEach(({ resolve }) => resolve());
    },
    onCalls() {
      throw new Error("Nobody called in this test.");
    },
    onTrouble() {
      troubles += 1;
    },
  });

  return {
    asked,
    troubles: () => troubles,
    untilKnown: (times) =>
      new Promise((resolve) => {
        waiting.push({ times, resolve });
      }),
  };
}

test("each request receives its own answer", async () => {
  const answers = (["offline", null] as const).values();
  const { untilKnown } = visit((socket) => {
    for (const problem of answers.take(1)) {
      say(socket, { kind: "answered", problem });
    }
  });

  await untilKnown(1);

  expect(
    await Promise.all([
      line?.ask({ kind: "invite", who: FRIEND }),
      line?.ask({ kind: "accept", who: FRIEND }),
    ]),
  ).toEqual(["offline", null]);
});

test("a failed send does not take the next request's answer", async () => {
  const { untilKnown } = visit((socket) => {
    say(socket, { kind: "answered", problem: "gone" });
  });

  await untilKnown(1);

  const failed = Object.defineProperty({ kind: "rename" } as const, "toJSON", {
    value() {
      throw new Error("Could not send");
    },
  });

  await expect(line?.ask(failed)).rejects.toThrow("Could not send");
  expect(await line?.ask({ kind: "remove", who: FRIEND })).toBe("gone");
});

test("a request without an answer fails when the connection falls, and is not made again", async () => {
  const { asked, troubles, untilKnown } = visit((socket) => {
    socket.terminate();
  });

  await untilKnown(1);

  const isBack = untilKnown(2);

  expect(await line?.ask({ kind: "remove", who: FRIEND })).toBe("unreachable");
  expect(await line?.ask({ kind: "accept", who: FRIEND })).toBe("unreachable"); // still down
  await isBack;
  await Bun.sleep(50);

  expect(troubles()).toBe(1);
  expect(asked).toEqual([{ kind: "remove", who: FRIEND }]);
});
