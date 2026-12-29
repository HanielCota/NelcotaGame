import { expect, test } from "bun:test";

import { findAccounts, findServer } from "./server-address";

test.each([
  ["https://jogo.example.com/", true, "wss://jogo.example.com", "https://jogo.example.com"],
  ["http://localhost:4181/", true, "ws://localhost:4181", "http://localhost:4181"],
  ["http://localhost:4180/", false, "ws://localhost:4181", "http://localhost:4181"],
  ["https://game.test:3000/", false, "wss://game.test:4181", "https://game.test:4181"],
])("the page of %s, published: %p, plays in %s", (page, isPublished, matches, accounts) => {
  expect(findServer(new URL(page), isPublished)).toBe(`${matches}/match`);
  expect(findAccounts(new URL(page), isPublished)).toBe(`${accounts}/api/auth`);
});
