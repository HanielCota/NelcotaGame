import { expect, test } from "bun:test";

import { findServer } from "./server-address";

test.each([
  ["https://jogo.example.com/", true, "wss://jogo.example.com/match"],
  ["http://localhost:4181/", true, "ws://localhost:4181/match"],
  ["http://localhost:4180/", false, "ws://localhost:4181/match"],
  ["https://game.test:3000/", false, "wss://game.test:4181/match"],
])("the page of %s, published: %p, plays in %s", (page, isPublished, server) => {
  expect(findServer(new URL(page), isPublished)).toBe(server);
});
