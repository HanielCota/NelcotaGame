import { expect, test } from "bun:test";

import { createMatch, ENEMY_LIFE, type Phase } from "@nelcota/game";

import { type World, worldBetween } from "./shown-match";

function worldOf(phase: Phase): World {
  return { ...createMatch(phase).readSurroundings(), friends: [] };
}

test("playing between states never makes a ripe fruit start growing again", () => {
  const world = worldOf(1);
  const { enemies } = worldBetween({ before: world, after: world, share: 0, lag: 3 });

  expect(enemies[0]?.actionSeconds).toBe(ENEMY_LIFE.growing);
});

test("a new phase starts with each enemy in its own place, although it has more of them", () => {
  const [before, after] = [worldOf(1), worldOf(2)];
  const { enemies } = worldBetween({ before, after, share: 0.5, lag: 0 });

  expect(after.enemies.length).toBeGreaterThan(before.enemies.length);
  expect(enemies.map(({ id, x, z, height }) => ({ id, x, z, height }))).toEqual(
    after.enemies.map(({ id, x, z, height }) => ({ id, x, z, height })),
  );
});

test("between two moments of a phase, an enemy is on the way", () => {
  const before = worldOf(1);
  const after = {
    ...before,
    enemies: before.enemies.map((enemy) => ({ ...enemy, x: enemy.x + 0.2 })),
  };
  const [enemy] = worldBetween({ before, after, share: 0.5, lag: 0 }).enemies;

  expect(enemy?.x).toBeCloseTo(Number(before.enemies[0]?.x) + 0.1);
});
