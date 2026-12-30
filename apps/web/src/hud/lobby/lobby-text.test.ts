import { describe, expect, test } from "bun:test";

import { describeLobby, describeWaiter, type LobbyStatus, type Waiter } from "./lobby-text";

const HOST: Waiter = {
  id: "player-1",
  nickname: "Ana",
  hero: "swordswoman",
  outfit: null,
  isHost: true,
  isReady: false,
  isAway: false,
};
const FRIEND: Waiter = {
  id: "player-2",
  nickname: "Bia",
  hero: "iceArcher",
  outfit: null,
  isHost: false,
  isReady: false,
  isAway: false,
};

function waiting(
  changes: Partial<Extract<LobbyStatus, { kind: "waiting" }>>,
): Extract<LobbyStatus, { kind: "waiting" }> {
  return {
    kind: "waiting",
    invite: "https://game.test/?sala=ABCDEFGH",
    you: HOST.id,
    seats: [HOST, FRIEND, null, null],
    canStart: false,
    ...changes,
  };
}

describe("the line of the room", () => {
  test("invites who is alone, unless there is a problem to tell", () => {
    expect(describeLobby({ kind: "alone", problem: null, nickname: "Ana" }, false)).toBe(
      "Convide até 3 amigos, ou jogue só.",
    );
    expect(
      describeLobby({ kind: "alone", problem: "Esta sala está cheia.", nickname: "Ana" }, false),
    ).toBe("Esta sala está cheia.");
  });

  test("asks who is signed out for an account, and tells who was invited that they were", () => {
    expect(describeLobby({ kind: "signedOut", isInvited: false }, false)).toStartWith("Crie uma");
    expect(describeLobby({ kind: "signedOut", isInvited: true }, false)).toStartWith("Um amigo");
  });

  test("says that the match of who plays alone is about to begin", () => {
    expect(describeLobby({ kind: "starting" }, false)).toBe("Começando a partida…");
  });

  test("says that the invite was copied only when it was", () => {
    const status = waiting({ seats: [HOST, null, null, null], canStart: true });

    expect(describeLobby(status, true)).toStartWith("Convite copiado.");
    expect(describeLobby(status, false)).toStartWith("A sala está aberta.");
  });

  test("names only who is still waited for", () => {
    const seats = [
      HOST,
      FRIEND,
      { ...FRIEND, id: "player-3", isReady: true },
      { ...FRIEND, id: "player-4", isAway: true },
    ];

    expect(describeLobby(waiting({ seats }), false)).toBe("Esperando Bia.");
  });

  test("counts the ones who are waited for when they are many", () => {
    const seats = [HOST, FRIEND, { ...FRIEND, id: "player-3" }, null];

    expect(describeLobby(waiting({ seats }), false)).toBe("Esperando 2 amigos.");
  });

  test("asks a friend to get ready, and then says who starts", () => {
    const you = FRIEND.id;
    const ready = waiting({ you, seats: [HOST, { ...FRIEND, isReady: true }], canStart: true });

    expect(describeLobby(waiting({ you }), false)).toBe("Aperte quando estiver pronto.");
    expect(describeLobby(ready, false)).toBe("Esperando o líder começar.");
    expect(describeLobby({ ...ready, you: HOST.id }, false)).toBe("Todos prontos. É só jogar.");
  });
});

test.each([
  [HOST, false, "Líder"],
  [HOST, true, "Você, líder"],
  [FRIEND, false, "Não pronto"],
  [{ ...FRIEND, isReady: true }, true, "Você, pronto"],
  [{ ...HOST, isAway: true }, false, "Voltando…"],
])("the plate over %o says what they are", (waiter, isMe, text) => {
  expect(describeWaiter(waiter, isMe)).toBe(text);
});
