import { expect, test } from "bun:test";

import { createMatch, type EnemyAction } from "@nelcota/game";

import type { ShownEnemy } from "../enemies/stance";
import { IceEffects } from "./ice-effects";

const FROZEN: EnemyAction = { kind: "frozen", steps: 30, seconds: 2.5 };
const A_FRAME = 1 / 60;

function enemyDoing(action: EnemyAction): ShownEnemy {
  const [enemy] = createMatch().readSurroundings().enemies;

  if (enemy === undefined) {
    throw new Error("A match starts with no enemy.");
  }

  return { ...enemy, action, actionSeconds: 0 };
}

/** The bursts of ice after these pictures, one after the other. */
function countBursts(pictures: readonly (readonly ShownEnemy[])[]): number {
  let bursts = 0;
  const effects = new IceEffects(() => {
    bursts += 1;
  });

  for (const enemies of pictures) {
    effects.show([], enemies, A_FRAME);
  }

  return bursts;
}

test("the ice breaks when somebody leaves it, on their feet or defeated", () => {
  const frozen = enemyDoing(FROZEN);

  expect(countBursts([[frozen], [enemyDoing({ kind: "chase", steps: 0 })]])).toBeGreaterThan(0);
  expect(countBursts([[frozen], [enemyDoing({ kind: "dying", steps: 0 })]])).toBeGreaterThan(0);
});

test("the ice of a match does not break in the next one, where the names are the same", () => {
  const hanging = enemyDoing({ kind: "hanging", steps: 0 });
  const calm = enemyDoing({ kind: "calm", steps: 0 });

  expect(countBursts([[enemyDoing(FROZEN)], [hanging]])).toBe(0);
  expect(countBursts([[enemyDoing(FROZEN)], [], [calm]])).toBe(0);
});
