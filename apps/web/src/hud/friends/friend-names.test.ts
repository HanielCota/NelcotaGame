import { expect, test } from "bun:test";

import { nameOfFriend } from "./friend-names";

test("the name of a friend tells that their connection fell", () => {
  expect(nameOfFriend({ nickname: "Bia", isAway: false })).toBe("Bia");
  expect(nameOfFriend({ nickname: "Bia", isAway: true })).toBe("Bia (voltando…)");
});
