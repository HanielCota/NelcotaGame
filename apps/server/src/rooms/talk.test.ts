import { expect, test } from "bun:test";

import { stepsIn } from "@nelcota/game";
import { MAX_TALK_LINES, readServerMessage, type ServerMessage } from "@nelcota/protocol";

import { Room } from "./room";
import type { Link, Seat } from "./seats/seat";

interface FakePage extends Link {
  readonly messages: ServerMessage[];
}

/** Keeps what the server says, after the same trip that a message makes over the network. */
function openPage(): FakePage {
  const messages: ServerMessage[] = [];

  return {
    messages,
    send(message) {
      const received = readServerMessage(JSON.stringify(message));

      if (received === null) {
        throw new Error(`The page would refuse: ${JSON.stringify(message)}`);
      }

      messages.push(received);
    },
    close: () => undefined,
  };
}

function enter(room: Room, page: Link, nickname: string): Seat {
  const seat = room.enter(
    { place: "ranch", hero: "swordswoman", nickname, player: nickname },
    page,
  );

  if (seat === null) {
    throw new Error("The room is full.");
  }

  return seat;
}

function say(room: Room, seat: Seat, ...texts: string[]): void {
  for (const text of texts) {
    room.receive(seat, { kind: "say", text });
  }
}

function linesHeardBy({ messages }: FakePage): string[] {
  return messages.flatMap((message) =>
    message.kind === "said" ? [`${message.line.nickname}: ${message.line.text}`] : [],
  );
}

function recalledBy({ messages }: FakePage): string[] {
  const talks = messages.flatMap((message) => (message.kind === "talk" ? [message.lines] : []));

  return talks.at(-1)?.map(({ text }) => text) ?? [];
}

function countHushed({ messages }: FakePage): number {
  return messages.filter(({ kind }) => kind === "hushed").length;
}

function wait(room: Room, seconds: number): void {
  for (let step = 0; step < stepsIn(seconds); step += 1) {
    room.advance();
  }
}

test("everybody of the room hears what somebody says, before the match and during it", () => {
  const room = new Room("ABCDEFGH");
  const [anaPage, biaPage] = [openPage(), openPage()];
  const [ana, bia] = [enter(room, anaPage, "Ana"), enter(room, biaPage, "Bia")];

  say(room, ana, "Vamos?");
  room.receive(bia, { kind: "ready", isReady: true });
  room.receive(ana, { kind: "start" });
  say(room, bia, "Cuidado com o chefe");

  expect(room.isPlaying).toBe(true);
  expect(linesHeardBy(anaPage)).toEqual(["Ana: Vamos?", "Bia: Cuidado com o chefe"]);
  expect(linesHeardBy(biaPage)).toEqual(linesHeardBy(anaPage));
});

test("nobody hears what is said in another room", () => {
  const page = openPage();
  const room = new Room("ABCDEFGH");

  enter(new Room("HGFEDCBA"), page, "Bia");
  say(room, enter(room, openPage(), "Ana"), "Oi");

  expect(linesHeardBy(page)).toBeEmpty();
});

test("who enters or comes back reads the last lines, and only them", () => {
  const room = new Room("ABCDEFGH");
  const ana = enter(room, openPage(), "Ana");
  const texts = Array.from({ length: MAX_TALK_LINES + 1 }, (_, index) => `Linha ${index}`);

  for (const text of texts) {
    say(room, ana, text);
    wait(room, 2);
  }

  const [biaPage, backPage] = [openPage(), openPage()];

  enter(room, biaPage, "Bia");
  room.comeBack(ana, backPage);

  expect(recalledBy(biaPage)).toEqual(texts.slice(1));
  expect(recalledBy(backPage)).toEqual(texts.slice(1));
});

test("who says too much is told so, and waits a little, also after entering again", () => {
  const room = new Room("ABCDEFGH");
  const [anaPage, biaPage] = [openPage(), openPage()];
  const ana = enter(room, anaPage, "Ana");

  enter(room, biaPage, "Bia");
  say(room, ana, "1", "2", "3", "4", "5", "6");

  expect(linesHeardBy(biaPage)).toHaveLength(5);
  expect(countHushed(anaPage)).toBe(1);
  expect(countHushed(biaPage)).toBe(0);

  room.closePage(ana);

  const againPage = openPage();
  const again = enter(room, againPage, "Ana");

  say(room, again, "7");

  expect(countHushed(againPage)).toBe(1);

  wait(room, 2.1);
  say(room, again, "8");

  expect(linesHeardBy(biaPage).at(-1)).toBe("Ana: 8");
});

test("who plays alone has no chat", () => {
  const room = new Room("ABCDEFGH", { isAlone: true });
  const page = openPage();

  say(room, enter(room, page, "Ana"), "Oi");

  expect(page.messages.map(({ kind }) => kind)).not.toContain("said");
  expect(page.messages.map(({ kind }) => kind)).not.toContain("talk");
});
