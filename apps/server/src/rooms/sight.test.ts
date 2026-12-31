import { expect, test } from "bun:test";

import {
  createMatch,
  type Enemy,
  type Heart,
  type Match,
  type MatchEvent,
  placePlayer,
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

test("the page knows who may still come back, and hears only of its own coins", () => {
  const match = createMatch();
  const paid = [
    { kind: "paid", who: "ana", coins: 12 },
    { kind: "paid", who: "bia", coins: 12 },
  ] as const;

  match.join("ana", "ranch", "iceArcher");
  match.join("bia", "ranch", "swordswoman");

  const state = lookAround(match, "ana", [{ id: "bia", nickname: "Bia", isAway: false }], {
    step: 1,
    done: 0,
    early: 0,
    events: paid,
  });
  const read = (hope: object) =>
    readServerMessage(
      JSON.stringify({ kind: "state", state: { ...state, hope: { ...state?.hope, ...hope } } }),
    );

  expect(read({})).toMatchObject({
    state: {
      hope: { rebirthsLeft: 3, vigilSteps: 0, isLost: false, losses: 0 },
      friends: [{ rebirths: 0 }],
      events: [paid[0]],
    },
  });
  expect(read({ rebirthsLeft: 0 })).not.toBeNull();
  expect([{ rebirthsLeft: 4 }, { rebirthsLeft: -1 }, { losses: 0.5 }].map(read)).toEqual([
    null,
    null,
    null,
  ]);
});

test("a page accepts what the bonfire mage leaves near it, and refuses what cannot be", () => {
  const match = createMatch();
  const here = PLACES.ranch;
  const hearth = { id: "skill-1", owner: "ana", ...here, steps: 12 };
  const meteor = { id: "skill-2", owner: "ana", ...here, steps: 30 };
  const barrier = { owner: "ana", health: 25, steps: 200 };
  const blazing = { ...firstFruit(match), ...here, blazeSteps: 90 };
  const covered: MatchEvent = { kind: "covered", who: "ana", health: 25, ...here };
  const body = placePlayer(here, { hero: "bonfireMage" });

  const state = lookAround(
    {
      ...match,
      findBody: () => ({ player: { ...body, barrier }, presses: new Map() }),
      findPlayer: () => ({ ...body, barrier }),
      readSurroundings: () => ({
        ...match.readSurroundings(),
        enemies: [{ ...blazing, action: { kind: "falling", steps: 0, shakeSeconds: 1 } }],
        hearths: [hearth, { ...hearth, id: "skill-3", z: here.z - 60 }],
        lavaMeteors: [meteor],
      }),
    },
    "ana",
    [{ id: "bia", nickname: "Bia", isAway: false }],
    { step: 1, done: 0, early: 0, events: [covered] },
  );
  const read = (change: object) =>
    readServerMessage(JSON.stringify({ kind: "state", state: { ...state, ...change } }));

  expect(read({})).toMatchObject({
    state: {
      player: { barrier },
      friends: [{ barrier }],
      enemies: [{ blazeSteps: 90 }],
      hearths: [hearth],
      lavaMeteors: [meteor],
      events: [covered],
    },
  });
  expect(
    [
      { player: { ...state?.player, barrier: { ...barrier, health: 1e9 } } },
      { hearths: [{ ...hearth, steps: 0.5 }] },
      { lavaMeteors: [{ ...meteor, damage: 900 }] },
      { events: [{ ...covered, health: "all" }] },
    ].map(read),
  ).toEqual([null, null, null, null]);
});
