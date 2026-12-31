import { expect, test } from "bun:test";

import { altarOf, type Hope } from "@nelcota/game";

import { type Falls, findAltar, findRescue, isSomebodyDown } from "./rescue";

const HOPE: Hope = { rebirthsLeft: 2, vigilSteps: 7, isLost: false, losses: 0 };
const UP = { kind: "free" } as const;
const DOWN = { kind: "fallen", steps: 90 } as const;

type Action = typeof UP | typeof DOWN;

/** Only what these questions read. */
function fall(player: Action, friends: readonly Action[], hope: Partial<Hope> = {}): Falls {
  const { x, z } = altarOf(4);

  return {
    phase: 4,
    hope: { ...HOPE, ...hope },
    player: { action: player, x: x + 10, z },
    friends: friends.map((action, index) => ({ action, nickname: `Amigo ${index}` })),
  };
}

test("who stands goes to the altar for the friends on the ground", () => {
  const match = fall(UP, [UP, DOWN]);

  expect(findAltar(match)).toEqual(altarOf(4));
  expect(findRescue(match)).toEqual({
    phase: 4,
    names: ["Amigo 1"],
    meters: 10,
    vigilSteps: 7,
  });
});

test("who is on the ground sees the altar and can help nobody", () => {
  const match = fall(DOWN, [UP]);

  expect(findAltar(match)).toEqual(altarOf(4));
  expect(findRescue(match)).toBeNull();
});

test.each([
  ["everybody stands", fall(UP, [UP])],
  ["nobody may come back", fall(UP, [DOWN], { rebirthsLeft: 0 })],
  ["the phase is lost", fall(DOWN, [DOWN], { isLost: true })],
  ["they play alone", fall(DOWN, [])],
])("the altar calls nobody when %s", (_, match) => {
  expect(findAltar(match)).toBeNull();
  expect(findRescue(match)).toBeNull();
});

test("somebody on the ground is anybody of the match", () => {
  expect([fall(UP, [UP]), fall(DOWN, []), fall(UP, [DOWN])].map(isSomebodyDown)).toEqual([
    false,
    true,
    true,
  ]);
});
