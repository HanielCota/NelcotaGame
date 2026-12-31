import { describe, expect, test } from "bun:test";

import { STANDING } from "@nelcota/game";

import {
  MAX_COMMANDS,
  MAX_PAGE_MESSAGE,
  MAX_SPEECH,
  readAccount,
  readNickname,
  readPageMessage,
  readRoomCode,
  readServerMessage,
  readSpeech,
  writeServerMessage,
} from "./protocol";

test("only the validated account fields reach the page", () => {
  const account = { id: "a-1", name: "Ana", username: "ana", email: "ana@example.com" };

  expect(readAccount({ ...account, name: " Ana ", extra: true })).toEqual(account);
  expect(readAccount({ ...account, username: null })).toBeNull();
  expect(readAccount({ ...account, email: "  " })).toBeNull();
  expect(readAccount({ ...account, name: "<b>Ana" })).toBeNull();
  expect(readAccount(null)).toBeNull();
});

test("malformed, excessive and invalid binary states are refused", () => {
  expect(readServerMessage(new ArrayBuffer(256001))).toBeNull();
  expect(readServerMessage(new Uint8Array([0xc1]).buffer)).toBeNull();
  expect(readServerMessage(new Uint8Array([0xdd, 255, 255, 255, 255]).buffer)).toBeNull();

  const invalid = writeServerMessage({ kind: "state", state: { step: -1 } }, true);

  expect(invalid).toBeInstanceOf(Uint8Array);
  expect(readServerMessage(Uint8Array.from(Buffer.from(invalid)).buffer)).toBeNull();
  expect(writeServerMessage({ kind: "pong", sequence: 1 }, true)).toBe(
    '{"kind":"pong","sequence":1}',
  );
});

function play(count: number, command: unknown = STANDING, seen: unknown = 1): string {
  return JSON.stringify({
    kind: "play",
    seen,
    commands: Array.from({ length: count }, () => command),
  });
}

test.each([
  ["ABCDEFGH", "ABCDEFGH"],
  [" abcdefg2 ", "ABCDEFG2"],
  ["ABCDEFG", null],
  ["ABCDEFGHJ", null],
  ["ABCDEFG0", null],
  ["", null],
])("the code %j of an address opens the room %j", (text, code) => {
  expect(readRoomCode(text)).toBe(code);
});

test.each([
  ["Haniel", "Haniel"],
  ["  José   da Mata ", "José da Mata"],
  ["Joa\u0303o_2", "João_2"],
  ["abcdefghijklmn", "abcdefghijklmn"],
  ["abcdefghijklmno", null],
  ["<b>Ana</b>", null],
  ["Ana\u202Eana", null],
  ["   ", null],
  ["", null],
])("the typed nickname %j becomes %j", (text, name) => {
  expect(readNickname(text)).toBe(name);
});

test.each([
  ["Vamos para a lagoa!", "Vamos para a lagoa!"],
  ["  duas\n linhas\t aqui ", "duas linhas aqui"],
  ["<b>Oi</b>", "<b>Oi</b>"],
  ["Joa\u0303o", "João"],
  ["👩‍🌾", "👩‍🌾"],
  ["a".repeat(MAX_SPEECH), "a".repeat(MAX_SPEECH)],
  ["a".repeat(MAX_SPEECH + 1), null],
  ["\u200B\u2060", null],
  ["   ", null],
  ["", null],
])("what was typed as %j is said as %j", (text, said) => {
  expect(readSpeech(text)).toBe(said);
});

test.each([
  [{ text: "Oi" }, true],
  [{ text: "👩‍🌾 ".repeat(20).trim() }, true],
  [{ text: "" }, false],
  [{ text: " Oi" }, false],
  [{ text: "duas\nlinhas" }, false],
  [{ text: "a".repeat(MAX_SPEECH + 1) }, false],
  [{ text: 1 }, false],
  [{ text: "Oi", nickname: "Outra pessoa" }, false],
  [{}, false],
])("a page that says %j is accepted: %j", (words, isAccepted) => {
  expect(readPageMessage(JSON.stringify({ kind: "say", ...words })) !== null).toBe(isAccepted);
});

describe("the waiting room", () => {
  const ana = {
    id: "player-1",
    nickname: "Ana",
    hero: "iceArcher",
    outfit: null,
    isHost: true,
    isReady: false,
    isAway: false,
  };
  const say = (seats: unknown[]): string =>
    JSON.stringify({ kind: "waiting", match: 0, room: { seats, canStart: true } });

  test("has every place, even the empty ones", () => {
    expect(readServerMessage(say([ana, null, null, null]))).not.toBeNull();
    expect(readServerMessage(say([ana, null, null]))).toBeNull();
    expect(readServerMessage(say([ana, null, null, null, null]))).toBeNull();
  });

  test("is refused when a person is not whole", () => {
    expect(readServerMessage(say([{ ...ana, isReady: "yes" }, null, null, null]))).toBeNull();
    expect(readServerMessage(say([{ id: "player-1" }, null, null, null]))).toBeNull();
    expect(readServerMessage(say([{ ...ana, hero: "king" }, null, null, null]))).toBeNull();
  });
});

const JOIN = {
  kind: "join",
  room: null,
  ticket: null,
  place: "ranch",
  hero: "iceArcher",
  isAlone: false,
};

describe("what a page sends", () => {
  test("may choose a blessing that exists, and says nothing else about it", () => {
    const bless = (more: object): unknown =>
      readPageMessage(JSON.stringify({ kind: "bless", ...more }));

    expect(bless({ blessing: "thunder" })).toEqual({ kind: "bless", blessing: "thunder" });
    expect(bless({ blessing: "immortality" })).toBeNull();
    expect(bless({ blessing: ["thunder"] })).toBeNull();
    expect(bless({ blessing: "thunder", who: "player-2" })).toBeNull();
    expect(bless({})).toBeNull();
  });

  test("has from one to the maximum of commands", () => {
    expect(readPageMessage(play(0))).toBeNull();
    expect(readPageMessage(play(1))).not.toBeNull();
    expect(readPageMessage(play(MAX_COMMANDS))).not.toBeNull();
    expect(readPageMessage(play(MAX_COMMANDS + 1))).toBeNull();
  });

  test("fits in a message even with every number and every want at its longest", () => {
    const longest = {
      walk: { x: -0.123_456_789_012_345_67, z: -0.123_456_789_012_345_67 },
      isSprinting: false,
      target: { x: -99.123_456_789_012_34, z: -99.123_456_789_012_34 },
      lockedOn: "x".repeat(40),
      wants: ["swing", "dodge", "whirlwind", "dash", "skySword", "parry", "drink"],
    };

    expect(play(MAX_COMMANDS, longest).length).toBeLessThan(MAX_PAGE_MESSAGE);
    expect(readPageMessage(play(MAX_COMMANDS, longest))).not.toBeNull();
  });

  test.each([
    ["a walk that is not a number", { ...STANDING, walk: { x: null, z: 0 } }],
    ["a walk without a side", { ...STANDING, walk: { x: 1 } }],
    ["a sprint that is not a yes or a no", { ...STANDING, isSprinting: 1 }],
    ["an absurd target", { ...STANDING, target: { x: 1e300, z: 0 } }],
    ["a lock on nobody", { ...STANDING, lockedOn: "" }],
    ["a lock on a giant name", { ...STANDING, lockedOn: "x".repeat(41) }],
    ["a lock that is not a name", { ...STANDING, lockedOn: 3 }],
    ["a want that does not exist", { ...STANDING, wants: ["win"] }],
    ["more than the page may say", { ...STANDING, health: 100 }],
  ])("is refused with %s", (_, command) => {
    expect(readPageMessage(play(1, command))).toBeNull();
  });

  test.each([null, -1, 1.5, "3"])("is refused when it saw the step %p", (seen) => {
    expect(readPageMessage(play(1, STANDING, seen))).toBeNull();
  });

  test("is refused when it is longer than the limit, even if the rest is right", () => {
    const text = JSON.stringify({ kind: "start" });

    expect(readPageMessage(text.padEnd(MAX_PAGE_MESSAGE))).not.toBeNull();
    expect(readPageMessage(text.padEnd(MAX_PAGE_MESSAGE + 1))).toBeNull();
  });
});

test("a page watches a friend or nobody, by a name of the usual size", () => {
  const watch = (friend: unknown): unknown =>
    readPageMessage(JSON.stringify({ kind: "watch", friend }));

  expect(watch("player-2")).toEqual({ kind: "watch", friend: "player-2" });
  expect(watch(null)).toEqual({ kind: "watch", friend: null });
  expect(["", "x".repeat(41), 2, ["player-2"], undefined].map(watch)).toEqual([
    null,
    null,
    null,
    null,
    null,
  ]);
});

describe("what a page says about its person", () => {
  test("is refused when it tells a name, which only the account does", () => {
    expect(readPageMessage(JSON.stringify(JOIN))).not.toBeNull();
    expect(readPageMessage(JSON.stringify({ ...JOIN, nickname: "Ana" }))).toBeNull();
    expect(readPageMessage(JSON.stringify({ kind: "rename" }))).not.toBeNull();
    expect(readPageMessage(JSON.stringify({ kind: "rename", nickname: "Ana" }))).toBeNull();
  });

  test("is refused with a hero that does not exist", () => {
    const choose = (hero: unknown): string => JSON.stringify({ kind: "choose", hero });

    expect(readPageMessage(choose("iceArcher"))).not.toBeNull();
    expect(readPageMessage(choose("swordswoman"))).not.toBeNull();
    expect(readPageMessage(choose("hunter"))).toBeNull(); // pages opened before he left the game
    expect(readPageMessage(choose("king"))).toBeNull();
    expect(readPageMessage(choose(null))).toBeNull();
    expect(readPageMessage(JSON.stringify({ ...JOIN, hero: undefined }))).toBeNull();
  });

  test("is refused when it does not say if the person plays alone", () => {
    expect(readPageMessage(JSON.stringify({ ...JOIN, isAlone: true }))).not.toBeNull();
    expect(readPageMessage(JSON.stringify({ ...JOIN, isAlone: undefined }))).toBeNull();
  });

  test("is refused when the code of the room could not be one", () => {
    expect(readPageMessage(JSON.stringify({ ...JOIN, room: "ABCDEFGH" }))).not.toBeNull();
    expect(readPageMessage(JSON.stringify({ ...JOIN, room: "ABCDEFG" }))).toBeNull();
    expect(readPageMessage(JSON.stringify({ ...JOIN, room: "ABCDEFG1" }))).toBeNull();
    expect(readPageMessage(JSON.stringify({ ...JOIN, room: "" }))).toBeNull();
  });
});

test.each(["", "null", "[]", "{", `{"kind":"state"}`, `{"kind":"state","state":{}}`])(
  "the page refuses from the server: %s",
  (text) => {
    expect(readServerMessage(text)).toBeNull();
  },
);
