import { expect, test } from "bun:test";

import type { MatchEvent } from "@nelcota/game";

import { createComboCounter, HOLD_SECONDS } from "./count-combo";

const HERE = { x: 0, z: 0 };

function hit(foe = "a", who = "me"): MatchEvent {
  return { kind: "hit", who, strike: "swing", foe, damage: 10, from: HERE, x: 1, z: 0 };
}

function hurt(who = "me"): MatchEvent {
  return { kind: "hurt", who, damage: 10, ...HERE };
}

test("each foe that a blow reaches counts, from one picture to the next", () => {
  const { count } = createComboCounter("me");

  expect(count([], 0.1)).toEqual({ hits: 0, share: 0 });
  expect(count([hit("a"), hit("b")], 0.1)).toEqual({ hits: 2, share: 1 });
  expect(count([hit("a")], 1)).toEqual({ hits: 3, share: 1 });
});

test("the time for the next hit runs out, and a new hit fills it again", () => {
  const { count } = createComboCounter("me");

  count([hit()], 0);

  expect(count([], HOLD_SECONDS / 2)).toEqual({ hits: 1, share: 0.5 });
  expect(count([hit()], HOLD_SECONDS / 4)).toEqual({ hits: 2, share: 1 });
  expect(count([], HOLD_SECONDS)).toEqual({ hits: 0, share: 0 });
});

test("a hit after a pause that was too long is the first one of another combo", () => {
  const { count } = createComboCounter("me");

  count([hit(), hit()], 0);

  expect(count([hit()], HOLD_SECONDS)).toEqual({ hits: 1, share: 1 });
});

test("a blow that the person takes ends it, and the hits after it count again", () => {
  const { count } = createComboCounter("me");

  count([hit(), hit()], 0);

  expect(count([hit(), hurt()], 0.1)).toEqual({ hits: 0, share: 0 });
  expect(count([hurt(), hit()], 0.1)).toEqual({ hits: 1, share: 1 });
});

test("what happens to a friend changes nothing", () => {
  const { count } = createComboCounter("me");

  count([hit()], 0);

  expect(count([hit("a", "friend"), hurt("friend")], 0)).toEqual({ hits: 1, share: 1 });
});

test("the hits of a match do not go on to the next one", () => {
  const { start, count } = createComboCounter("me");

  count([hit()], 0);
  start();

  expect(count([], 0)).toEqual({ hits: 0, share: 0 });
});
