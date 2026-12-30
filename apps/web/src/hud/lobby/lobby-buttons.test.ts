import { expect, test } from "bun:test";

import { nextPageOf } from "./lobby-buttons";

test.each([
  ["checking", "alone", "home"],
  ["alone", "opening", "room"],
  ["alone", "waiting", "room"],
  ["waiting", "alone", "home"],
  ["waiting", "signedOut", "home"],
  ["alone", "unreachable", "home"],
] as const)("who goes from %s to %s sees the page %s", (before, now, page) => {
  expect(nextPageOf(before, now)).toBe(page);
});

test.each([
  ["alone", "alone"],
  ["alone", "starting"],
  ["opening", "waiting"],
  ["waiting", "waiting"],
  ["waiting", "returning"],
  ["returning", "waiting"],
] as const)("who goes from %s to %s stays in the page that they chose", (before, now) => {
  expect(nextPageOf(before, now)).toBeNull();
});
