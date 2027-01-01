import { expect, test } from "bun:test";

import {
  type AttackKind,
  ATTACKS,
  BOSSES,
  ENEMIES,
  type Enemy,
  ENEMY_LIFE,
  type EnemyAction,
  type EnemyKind,
} from "@nelcota/game";

import type { Stance } from "./pose";
import { type ShownEnemy, stanceOf } from "./stance";

const PERCH = { x: 1, z: 2, height: 2 };

const BOSS_ATTACKS = BOSSES.flatMap((kind) =>
  ENEMIES[kind].attacks.map((attack): [EnemyKind, AttackKind] => [kind, attack]),
);

function shown(action: EnemyAction, actionSeconds: number, more: Partial<Enemy> = {}): ShownEnemy {
  return {
    id: "enemy",
    kind: "cashew",
    phase: 1,
    party: 1,
    part: 1,
    x: 1,
    z: 2,
    radius: 0.5,
    height: 0,
    heading: 0,
    health: 10,
    push: { x: 0, z: 0 },
    isAngry: false,
    outburstWait: null,
    chillSteps: 0,
    bleedSteps: 0,
    burnSteps: 0,
    burntBy: null,
    blazeSteps: 0,
    blazeBy: null,
    slowSteps: 0,
    sunkSteps: 0,
    seal: null,
    woundedBy: null,
    lastAttack: null,
    attacksDone: 0,
    perch: PERCH,
    home: PERCH,
    ...more,
    action,
    actionSeconds,
  };
}

function attackOf(
  kind: EnemyKind,
  seconds: number,
  attack: AttackKind = ENEMIES[kind].attacks[0],
): ShownEnemy {
  const from = { x: 1, z: 2 };
  const target = { x: 1, z: 7 };

  return shown({ kind: "attack", steps: 0, attack, from, target, left: 0 }, seconds, { kind });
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

/** The first picture of an attack is the last one of its warning, or the body would jump. */
test.each(BOSS_ATTACKS)("the %s starts the %s from the pose of its warning", (kind, attack) => {
  const place = { x: 1, z: 2 };
  const windup = { kind: "windup", steps: 0, attack, from: place, target: place, left: 0 } as const;
  const warned = stanceOf(shown(windup, ATTACKS[attack].windupSeconds, { kind }), 0);
  const left = stanceOf(attackOf(kind, 0, attack), 0);

  expect(Math.abs(left.flip - warned.flip)).toBeLessThan(0.01);
  expect(Math.abs(left.turn - warned.turn)).toBeLessThan(0.01);
  expect(Math.abs(left.fling - warned.fling)).toBeLessThan(0.75);
  expect(Math.abs(left.stretch - warned.stretch)).toBeLessThan(0.6);
});

test.each(BOSS_ATTACKS)("the %s never has an impossible body in the %s", (kind, attack) => {
  const { seconds } = ATTACKS[attack];
  const stances = Array.from({ length: 60 }, (_, index) =>
    stanceOf(attackOf(kind, (index / 59) * seconds, attack), index / 60),
  );

  expect(
    stances.every((stance) => Object.values<number>({ ...stance }).every(Number.isFinite)),
  ).toBe(true);
  expect(Math.min(...stances.map(({ stretch }) => stretch))).toBeGreaterThan(0.5);
  expect(Math.max(...stances.map(({ stretch }) => stretch))).toBeLessThan(1.5);
});

/** The rest starts on its feet and facing its prey. */
test.each(BOSS_ATTACKS)("the %s ends the %s without a leftover somersault", (kind, attack) => {
  const { flip, limbs } = stanceOf(attackOf(kind, ATTACKS[attack].seconds, attack), 0);

  expect(Math.cos(flip)).toBeCloseTo(1);
  expect(limbs).toBeCloseTo(1);
});

test("the slide comes back head first, and not backwards", () => {
  const turnAt = (seconds: number): number =>
    stanceOf(attackOf("mudCashew", seconds, "mudSlide"), 0).turn;

  expect(turnAt(0.4)).toBe(0);
  expect(turnAt(1.2)).toBeCloseTo(Math.PI);
  expect(Math.cos(turnAt(ATTACKS.mudSlide.seconds))).toBeCloseTo(1);
});

test("who charges stops its legs when the body stops", () => {
  const stepsAt = (seconds: number): number =>
    stanceOf(attackOf("kingCashew", seconds, "royalRush"), 0).steps;

  expect(stepsAt(0.75)).toBe(stepsAt(0.8));
  expect(stepsAt(0.3)).not.toBeCloseTo(stepsAt(0.35), 1);
});

test("only who throws moves the arms to the front in the attack", () => {
  expect(stanceOf(attackOf("greenNut", 0), 0).fling).toBeLessThan(0);
  expect(stanceOf(attackOf("greenNut", 0.65), 0).fling).toBeCloseTo(1);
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

test("the legs follow the ground, and not the clock", () => {
  const chase = shown({ kind: "chase", steps: 0 }, 1);
  const calm = shown({ kind: "calm", steps: 0 }, 1);
  const stepsAt = (enemy: ShownEnemy, meters: number, share: number, time = 3): number =>
    stanceOf(enemy, time, { meters, share }).steps;

  expect(stepsAt(chase, 0.4, 1, 3)).toBe(stepsAt(chase, 0.4, 1, 4));
  expect(stepsAt(chase, 0.4, 1)).not.toBeCloseTo(stepsAt(chase, 0.8, 1), 1);
  expect(stepsAt(chase, 0.4, 0)).toBe(0);
  expect(stepsAt(calm, 0.4, 1)).toBe(stepsAt(chase, 0.4, 1)); // on its way home
});

test.each(["cashew", ...BOSSES] as const)("the %s that stops only breathes", (kind) => {
  const chase = shown({ kind: "chase", steps: 0 }, 1, { kind });
  const calm = shown({ kind: "calm", steps: 0 }, 1, { kind });

  expect(stanceOf(chase, 2)).toEqual(stanceOf(calm, 2));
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
  const windup = {
    kind: "windup",
    steps: 0,
    attack: "explosion",
    from: place,
    target: place,
    left: 0,
  } as const;
  const dying = { kind: "dying", steps: 0 } as const;

  expect(sizeAt(windup, 0)).toBe(1);
  expect(sizeAt(windup, ATTACKS.explosion.windupSeconds)).toBeGreaterThan(1.3);
  expect(sizeAt(dying, 0)).toBeGreaterThan(1.3);
  expect(sizeAt(dying, 0.2)).toBe(0);
});
