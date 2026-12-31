import { expect, test } from "bun:test";

import { createMatch, fullHealthOf, type Phase, placePlayer } from "@nelcota/game";
import type { Friend, MatchState } from "@nelcota/protocol";

import { openState } from "./online-moment";

/** A state in which nothing changed since the phase started. */
function quiet(phase: Phase): MatchState {
  return {
    step: 1,
    done: 0,
    early: 0,
    player: placePlayer({ x: 0, z: 0 }),
    presses: [],
    friends: [],
    dummies: [],
    enemies: [],
    whirlwinds: [],
    fallingSwords: [],
    arrows: [],
    arrowRains: [],
    thrownAxes: [],
    batFlocks: [],
    lunarFields: [],
    umbralRifts: [],
    hearths: [],
    lavaMeteors: [],
    mines: [],
    hearts: [],
    phase,
    defeatedBosses: [],
    hope: { rebirthsLeft: 3, vigilSteps: 0, isLost: false, losses: 0 },
    events: [],
  };
}

test.each([1, 2, 3] as const)("the enemies that nobody sees are the ones of phase %d", (phase) => {
  const { enemies } = openState(quiet(phase), "ana");

  expect(enemies).toEqual([...createMatch(phase).readSurroundings().enemies]);
  expect(enemies.every((enemy) => enemy.phase === phase)).toBe(true);
});

const FRIEND: Friend = {
  ...placePlayer({ x: 0, z: 0 }),
  id: "bia",
  nickname: "Bia",
  isAway: false,
};

test("the enemies that nobody sees are whole, and as strong as the group asks", () => {
  const alone = openState(quiet(1), "ana").enemies;
  const together = openState({ ...quiet(1), friends: [FRIEND] }, "ana").enemies;
  const again = openState(quiet(1), "ana").enemies;

  expect(together.every((enemy) => enemy.health === fullHealthOf(enemy))).toBe(true);
  expect(together.map(({ party }) => party)).toEqual(alone.map(() => 2));
  expect(again).toEqual(alone);
});
