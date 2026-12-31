import { expect, test } from "bun:test";

import {
  createMatch,
  type Enemy,
  type Heart,
  type Match,
  type MatchEvent,
  PLACES,
} from "@nelcota/game";
import { readServerMessage } from "@nelcota/protocol";

import { lookAround } from "./sight";

function firstFruit(match: Match): Enemy {
  const [fruit] = match.readSurroundings().enemies;

  if (fruit === undefined) {
    throw new Error("Missing fruit");
  }

  return fruit;
}

test("the page already knows the fruit on each branch, but needs to see it fall and grow back", () => {
  const match = createMatch(3);
  const near = firstFruit(match);
  const growing = { ...near, action: { kind: "hanging", steps: 1 } as const };
  const falling = { ...near, action: { kind: "falling", steps: 0, shakeSeconds: 1 } as const };
  const see = (enemy: Enemy) =>
    lookAround(
      {
        ...match,
        readSurroundings: () => ({ ...match.readSurroundings(), enemies: [enemy] }),
      },
      "ana",
      [],
      { step: 1, done: 0, early: 0, events: [] },
    )?.enemies;

  match.join("ana", "crossroads", "iceArcher");
  expect(see(near)).toEqual([]);
  expect(see(growing)).toMatchObject([{ action: growing.action }]);
  expect(see(falling)).toMatchObject([{ action: falling.action }]);
});

test("a page accepts the hearts that are near and what one of them gave", () => {
  const match = createMatch();
  const here = PLACES.ranch;
  const near: Heart = { id: "skill-1", x: here.x + 3, z: here.z, steps: 12 };
  const far: Heart = { id: "skill-2", x: here.x, z: here.z - 60, steps: 12 };
  const healed: MatchEvent = { kind: "healed", who: "ana", health: 12.5, ...here };

  match.join("ana", "ranch", "iceArcher");

  const state = lookAround(
    {
      ...match,
      readSurroundings: () => ({ ...match.readSurroundings(), hearts: [near, far] }),
    },
    "ana",
    [],
    { step: 1, done: 0, early: 0, events: [healed] },
  );

  expect(state).toMatchObject({ hearts: [near], events: [healed] });
  expect(readServerMessage(JSON.stringify({ kind: "state", state }))).toMatchObject({
    state: { hearts: [near], events: [healed] },
  });
});
