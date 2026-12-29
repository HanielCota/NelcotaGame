import { expect, test } from "bun:test";

import { nameOfFriend, nameOfPlayer } from "./friend-names";

test.each([
  ["player-2", null, "Espadachim 2"],
  ["me", null, "Espadachim"],
  ["", null, "Espadachim"],
  ["player-2", "Bia", "Bia"],
])("who is %s in the match, with the nickname %j, is called %s", (id, nickname, name) => {
  expect(nameOfPlayer({ id, nickname })).toBe(name);
});

test("the name of a friend tells that their connection fell", () => {
  expect(nameOfFriend({ id: "player-2", nickname: "Bia", isAway: true })).toBe("Bia (voltando…)");
});
