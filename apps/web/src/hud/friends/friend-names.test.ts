import { expect, test } from "bun:test";

import { nameOfFriend } from "./friend-names";

test("the name of a friend tells that they, or their connection, fell", () => {
  expect(nameOfFriend({ nickname: "Bia", isAway: false, isDown: false })).toBe("Bia");
  expect(nameOfFriend({ nickname: "Bia", isAway: false, isDown: true })).toBe("Bia caiu");
  expect(nameOfFriend({ nickname: "Bia", isAway: true, isDown: true })).toBe("Bia (voltando…)");
});
