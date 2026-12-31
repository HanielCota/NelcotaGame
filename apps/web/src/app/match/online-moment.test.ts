import { expect, test } from "bun:test";

import { createMatch, type Phase, placePlayer } from "@nelcota/game";
import type { MatchState } from "@nelcota/protocol";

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
    mines: [],
    hearts: [],
    phase,
    defeatedBosses: [],
    events: [],
  };
}

test.each([1, 2, 3] as const)("the enemies that nobody sees are the ones of phase %d", (phase) => {
  const { enemies } = openState(quiet(phase), "ana");

  expect(enemies).toEqual([...createMatch(phase).readSurroundings().enemies]);
  expect(enemies.every((enemy) => enemy.phase === phase)).toBe(true);
});
