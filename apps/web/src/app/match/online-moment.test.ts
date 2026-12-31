import { expect, test } from "bun:test";

import { createMatch, fullHealthOf, type Phase, placePlayer } from "@nelcota/game";
import type { Friend, MatchState } from "@nelcota/protocol";

import { openState } from "./online-moment";
import { ME } from "./shown-match";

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
    mines: [],
    hearts: [],
    phase,
    defeatedBosses: [],
    trees: [],
    rite: { share: 0, wakingSteps: null },
    hope: {
      rebirthsLeft: 3,
      haul: null,
      vigil: null,
      canBossesHeal: true,
      isLost: false,
      losses: 0,
    },
    events: [],
  };
}

test.each([1, 2, 3] as const)("the enemies that nobody sees are the ones of phase %d", (phase) => {
  const { enemies } = openState(quiet(phase), "ana");

  expect(enemies).toEqual([...createMatch(phase).readSurroundings().enemies]);
  expect(enemies.every((enemy) => enemy.phase === phase)).toBe(true);
});

test("who is taken to the campfire and who is helped have the names of the page", () => {
  const { hope } = quiet(1);
  const read = (who: string) =>
    openState(
      { ...quiet(1), hope: { ...hope, haul: { who, steps: 4 }, vigil: { who, steps: 5 } } },
      "ana",
    ).hope;

  expect(read("ana")).toMatchObject({ haul: { who: ME, steps: 4 }, vigil: { who: ME, steps: 5 } });
  expect(read("bia")).toMatchObject({ haul: { who: "bia" }, vigil: { who: "bia" } });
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
