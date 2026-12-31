import { expect, test } from "bun:test";

import { readSettings } from "./settings";

const COMPLETE = {
  BETTER_AUTH_URL: "https://game.example.com/",
  BETTER_AUTH_SECRET: "x".repeat(32),
  DATABASE_FILE: "/data/nelcota.sqlite",
};

test("reads the settings of a published server", () => {
  const { address, secret, file } = readSettings(COMPLETE, true);

  expect(address).toBe("https://game.example.com");
  expect(secret).toBe(COMPLETE.BETTER_AUTH_SECRET);
  expect(file).toEndWith("nelcota.sqlite");
});

test("keeps the accounts in the usual file when nobody chose another", () => {
  expect(readSettings({ ...COMPLETE, DATABASE_FILE: " " }, true).file).toEndWith("nelcota.sqlite");
});

test("needs no variable while the game is developed", () => {
  expect(readSettings({}, false).address).toBe("http://localhost:4181");
});

test.each([
  ["BETTER_AUTH_URL", undefined],
  ["BETTER_AUTH_URL", "game"],
  ["BETTER_AUTH_URL", "ftp://game.example.com"],
  ["BETTER_AUTH_URL", "https://user@game.example.com"],
  ["BETTER_AUTH_URL", "https://game.example.com/not-the-game"],
  ["BETTER_AUTH_URL", "https://game.example.com/?other=yes"],
  ["BETTER_AUTH_URL", "https://game.example.com/#fragment"],
  // eslint-disable-next-line no-restricted-syntax -- the server has to refuse this one
  ["BETTER_AUTH_URL", "http://game.example.com"],
  ["BETTER_AUTH_SECRET", " "],
  ["BETTER_AUTH_SECRET", "x".repeat(31)],
  ["BETTER_AUTH_SECRET", readSettings({}, false).secret],
])("does not publish with %s as %p", (name, value) => {
  expect(() => readSettings({ ...COMPLETE, [name]: value }, true)).toThrow(name);
});
