import { describe, expect, test } from "bun:test";

import {
  createMatch,
  type Enemy,
  type Heart,
  LANDS,
  type Match,
  type MatchEvent,
  type Phase,
  placePlayer,
  PLACES,
  stepsIn,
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
      hope: {
        rebirthsLeft: 3,
        haul: null,
        vigil: null,
        canBossesHeal: true,
        isLost: false,
        losses: 0,
      },
      friends: [{ rebirths: 0 }],
      events: [paid[0]],
    },
  });
  expect(read({ rebirthsLeft: 0 })).not.toBeNull();
  expect(
    [
      { rebirthsLeft: 4 },
      { rebirthsLeft: -1 },
      { losses: 0.5 },
      { canBossesHeal: 1 },
      { haul: { who: "ana" } },
      { vigil: { who: "ana", steps: -1 } },
    ].map(read),
  ).toEqual([null, null, null, null, null, null]);
  expect(read({ haul: { who: "ana", steps: 3 } })).not.toBeNull();
});

describe("who watches a friend that is far away", () => {
  const near: Heart = { id: "near", x: PLACES.ranch.x + 3, z: PLACES.ranch.z, steps: 1 };
  const far: Heart = { id: "far", x: PLACES.stoneCircle.x, z: PLACES.stoneCircle.z, steps: 1 };

  function seenBy(isDown: boolean, watching: string | null): string[] | undefined {
    const match = createMatch();

    match.join("ana", "ranch", "iceArcher");
    match.join("bia", "stoneCircle", "swordswoman");

    const body = match.findBody("ana");

    if (body === undefined) {
      throw new Error("Ana is not in the match.");
    }

    const action = isDown ? ({ kind: "fallen", steps: 90 } as const) : body.player.action;
    const state = lookAround(
      {
        ...match,
        findBody: () => ({ ...body, player: { ...body.player, action } }),
        readSurroundings: () => ({ ...match.readSurroundings(), hearts: [near, far] }),
      },
      "ana",
      [],
      { step: 1, done: 0, early: 0, events: [], watching },
    );

    return state?.hearts.map(({ id }) => id);
  }

  test("sees what is around them, but only from the ground", () => {
    expect(seenBy(true, "bia")).toEqual(["far"]);
    expect(seenBy(true, null)).toEqual(["near"]);
    expect(seenBy(false, "bia")).toEqual(["near"]);
  });

  test("sees what is around their own body when nobody has that name", () => {
    expect(seenBy(true, "caio")).toEqual(["near"]);
  });
});

test("the last phase tells its stage, and nobody is told of one that does not exist", () => {
  const see = (phase: Phase) => {
    const match = createMatch(phase);

    match.join("ana", "ranch", "iceArcher");

    return lookAround(match, "ana", [], { step: 1, done: 0, early: 0, events: [] });
  };

  const read = (finale: object | null) =>
    readServerMessage(JSON.stringify({ kind: "state", state: { ...see(6), finale } }));

  expect(see(5)).toMatchObject({ finale: null });
  expect(see(6)).toMatchObject({ finale: { stage: "altar", steps: 0 } });
  expect(read({ stage: "waking", steps: 12 })).toMatchObject({
    state: { finale: { stage: "waking", steps: 12 } },
  });
  expect(read(null)).not.toBeNull();
  expect(
    [
      { stage: "party", steps: 0 },
      { stage: "fight", steps: -1 },
      { stage: "fight", steps: 0.5 },
    ].map(read),
  ).toEqual([null, null, null]);
});

test("the page accepts the last boss of four people, who has the most health of all", () => {
  const match = createMatch(6);
  const friends = ["ana", "bia", "caio", "davi"];

  for (const name of friends) {
    match.join(name, "ranch", "iceArcher");
  }

  for (let step = 0; step < stepsIn(1); step += 1) {
    match.step();
  }

  const { enemies } = match.readSurroundings();
  const health = Math.max(...enemies.map((enemy) => enemy.health));
  const state = lookAround(
    {
      ...match,
      readSurroundings: () => ({
        ...match.readSurroundings(),
        enemies: enemies.map((enemy) => ({ ...enemy, action: { kind: "chase", steps: 0 } })),
      }),
    },
    "ana",
    [],
    {
      step: 1,
      done: 0,
      early: 0,
      events: [{ kind: "mended", foe: "boss", health, x: 0, z: 0 }],
    },
  );

  expect(health).toBeGreaterThan(10_000);
  expect(state?.enemies.map((enemy) => enemy.health)).toContain(health);
  expect(readServerMessage(JSON.stringify({ kind: "state", state }))).not.toBeNull();
});

test("the page knows in which part of the last fight he is", () => {
  const match = createMatch(6);
  const boss: Enemy = { ...firstFruit(createMatch(1)), kind: "cajuBravo", phase: 6, part: 2 };

  match.join("ana", "ranch", "iceArcher");

  const state = lookAround(
    {
      ...match,
      readSurroundings: () => ({
        ...match.readSurroundings(),
        enemies: [{ ...boss, ...LANDS.heart.middle, action: { kind: "chase", steps: 0 } }],
      }),
    },
    "ana",
    [],
    { step: 1, done: 0, early: 0, events: [] },
  );

  expect(readServerMessage(JSON.stringify({ kind: "state", state }))).toMatchObject({
    state: { enemies: [{ part: 2 }] },
  });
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

test("what is at rest in an enemy does not travel, and the page reads it as it was", () => {
  const match = createMatch(3);
  const action = { kind: "calm", steps: 4 } as const;
  const resting = { ...firstFruit(match), ...PLACES.ranch, height: 0, action };
  const troubled: Enemy = {
    ...resting,
    height: 1.5,
    isAngry: true,
    chillSteps: 7,
    slowSteps: 2,
    seal: { kind: "moon", steps: 3, shards: [] },
  };

  match.join("ana", "ranch", "iceArcher");

  const state = lookAround(
    {
      ...match,
      readSurroundings: () => ({ ...match.readSurroundings(), enemies: [resting, troubled] }),
    },
    "ana",
    [],
    { step: 1, done: 0, early: 0, events: [] },
  );
  const text = JSON.stringify({ kind: "state", state });
  const message = readServerMessage(text);

  expect(text.match(/"seal"/g)).toHaveLength(1);
  expect(text.match(/"bleedSteps"/g)).toBeNull();
  expect(message).toMatchObject({
    state: {
      enemies: [resting, troubled].map((enemy) => ({
        height: enemy.height,
        isAngry: enemy.isAngry,
        part: enemy.part,
        chillSteps: enemy.chillSteps,
        bleedSteps: enemy.bleedSteps,
        slowSteps: enemy.slowSteps,
        weakSteps: enemy.weakSteps,
        seal: enemy.seal,
      })),
    },
  });
});
