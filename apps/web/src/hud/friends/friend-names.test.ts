import { expect, test } from "bun:test";

import { nameOfPlayer } from "./friend-names";

test.each([
  ["player-2", "Espadachim 2"],
  ["me", "Espadachim"],
  ["", "Espadachim"],
])("who is %s in the match is called %s", (id, name) => {
  expect(nameOfPlayer(id)).toBe(name);
});
