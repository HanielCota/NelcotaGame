import { expect, test } from "bun:test";

import { ENEMIES, type Enemy, ENEMY_LIFE, type EnemyAction, type EnemyKind } from "@nelcota/game";

import { type ShownEnemy, type Stance, stanceOf } from "./stance";

const PERCH = { x: 1, z: 2, height: 2 };

function shown(action: EnemyAction, actionSeconds: number, more: Partial<Enemy> = {}): ShownEnemy {
  return {
    id: "enemy",
    kind: "cashew",
    phase: 1,
    x: 1,
    z: 2,
    radius: 0.5,
    height: 0,
    heading: 0,
    health: 10,
    push: { x: 0, z: 0 },
    isAngry: false,
    chillSteps: 0,
    perch: PERCH,
    home: PERCH,
    ...more,
    action,
    actionSeconds,
  };
}

function attackOf(kind: EnemyKind, seconds: number): ShownEnemy {
  const place = { x: 1, z: 2 };

  return shown({ kind: "attack", steps: 0, from: place, target: place, left: 0 }, seconds, {
    kind,
  });
}

test("in the tree it is a small fruit, upside down and without limbs", () => {
  const { size, flip, limbs } = stanceOf(shown({ kind: "hanging", steps: 0 }, 60), 0);

  expect(size).toBeLessThan(0.5);
  expect(limbs).toBe(0);
  expect(Math.cos(flip)).toBeLessThan(-0.8);
});

test("it wakes up on its head and ends on its feet, with its full size", () => {
  const action = { kind: "waking", steps: 0 } as const;
  const start = stanceOf(shown(action, 0), 0);
  const end = stanceOf(shown(action, ENEMY_LIFE.waking), 0);

  expect(start.flip).toBeCloseTo(Math.PI, 5);
  expect(start.limbs).toBe(0);
  expect(end.flip).toBeCloseTo(0, 5);
  expect(end.size).toBeCloseTo(1, 5);
  expect(end.limbs).toBeCloseTo(1, 5);
  expect(end.lift).toBeCloseTo(0, 5);
});

test("the fall ends in the pose in which the awakening starts", () => {
  const fallen = stanceOf(shown({ kind: "falling", steps: 0, shakeSeconds: 0.5 }, 2), 0);
  const awake = stanceOf(shown({ kind: "waking", steps: 0 }, 0), 0);

  expect(fallen.flip).toBeCloseTo(awake.flip, 5);
  expect(fallen.size).toBeCloseTo(awake.size, 5);
});

test("only who throws moves the arms to the front in the attack", () => {
  expect(stanceOf(attackOf("greenNut", 0), 0).fling).toBe(1);
  expect(stanceOf(attackOf("greenNut", ENEMIES.greenNut.flightSeconds), 0).fling).toBe(0);
  expect(stanceOf(attackOf("cashew", 0), 0).fling).toBe(0);
});

test("a mini boss that roars raises its fists and swells, and ends as it started", () => {
  const roarAt = (share: number): Stance =>
    stanceOf(
      shown({ kind: "roar", steps: 0 }, ENEMY_LIFE.roaring * share, { kind: "goldCashew" }),
      0,
    );

  expect(roarAt(0.5).fists).toBeCloseTo(1);
  expect(roarAt(0.5).size).toBeGreaterThan(1.1);
  expect(roarAt(0)).toMatchObject({ size: 1, stretch: 1 });
  expect(roarAt(1).size).toBeCloseTo(1);
  expect(roarAt(1).fists).toBeCloseTo(0);
});

test("inside the ice nothing moves", () => {
  const frozenAt = (seconds: number): Stance =>
    stanceOf(shown({ kind: "frozen", steps: 0, seconds: 2 }, seconds), seconds);

  expect(frozenAt(0.3)).toEqual(frozenAt(1.7));
  expect(frozenAt(0).lift).toBe(0);
});

test("a bomb swells until the blast, and nothing is left of it a moment later", () => {
  const place = { x: 1, z: 2 };
  const sizeAt = (action: EnemyAction, seconds: number): number =>
    stanceOf(shown(action, seconds, { kind: "bombCashew" }), 0).size;
  const windup = { kind: "windup", steps: 0, target: place, left: 0 } as const;
  const dying = { kind: "dying", steps: 0 } as const;

  expect(sizeAt(windup, 0)).toBe(1);
  expect(sizeAt(windup, ENEMIES.bombCashew.windupSeconds)).toBeGreaterThan(1.3);
  expect(sizeAt(dying, 0)).toBeGreaterThan(1.3);
  expect(sizeAt(dying, 0.2)).toBe(0);
});
