import { expect, test } from "bun:test";

import { ATTACKS, type EnemyAction, MINE, stepsIn } from "@nelcota/game";

import type { ShownEnemy } from "../stance";
import { blowsOf, blowsOfMine, flyingFrom, type ShownMine } from "./coming-blows";

const FROM = { x: 0, z: 0 };
const TARGET = { x: 0, z: 5 };
const PERCH = { ...FROM, height: 0 };

function doing(action: EnemyAction, actionSeconds: number): ShownEnemy {
  return {
    id: "boss",
    kind: "queenNut",
    phase: 1,
    ...FROM,
    radius: 1,
    height: 0,
    heading: 0,
    health: 10,
    push: FROM,
    isAngry: false,
    chillSteps: 0,
    bleedSteps: 0,
    woundedBy: null,
    lastAttack: null,
    attacksDone: 0,
    perch: PERCH,
    home: FROM,
    action,
    actionSeconds,
  };
}

const NUT_RAIN = {
  steps: 0,
  attack: "nutRain",
  from: FROM,
  target: TARGET,
  left: 0,
} as const;

function mine(fuseSeconds: number | null): ShownMine {
  return {
    id: "mine-1",
    foe: "boss",
    ...TARGET,
    steps: 60,
    seconds: 1,
    fuseSteps: null,
    fuseSeconds,
  };
}

/** The mark over who the rain is aimed at. */
function middleBlowAt(seconds: number) {
  return blowsOf(doing({ kind: "attack", ...NUT_RAIN }, seconds)).find(
    ({ shape }) => shape.x === TARGET.x && shape.z === TARGET.z,
  );
}

test("only the first marks are on the ground while the enemy gathers strength", () => {
  const blows = blowsOf(doing({ kind: "windup", ...NUT_RAIN }, 0.3));

  expect(blows).toHaveLength(6);
  expect(Math.min(...blows.map(({ moment }) => moment.fill))).toBeGreaterThan(0);
  expect(Math.max(...blows.map(({ moment }) => moment.fill))).toBeLessThan(1);
});

test("a mark is full when the blow lands, shines for an instant and goes away", () => {
  const [first] = ATTACKS.nutRain.zones(NUT_RAIN);
  const landsAt = Number(first?.landsAt);
  const momentAt = (seconds: number) => middleBlowAt(seconds)?.moment;

  expect(momentAt(landsAt - 0.01)?.fill).toBeCloseTo(1, 1);
  expect(momentAt(landsAt - 0.01)?.flash).toBe(0);
  expect(momentAt(landsAt + 0.02)?.flash).toBeGreaterThan(0.8);
  expect(momentAt(landsAt + 0.5)).toBeUndefined();
});

test("a nut leaves the hands and reaches the ground together with the blow", () => {
  const sharesAt = (seconds: number): number[] =>
    flyingFrom(doing({ kind: "attack", ...NUT_RAIN }, seconds)).map(({ share }) => share);

  expect(sharesAt(0.1)).toHaveLength(6);
  expect(Math.max(...sharesAt(0.74))).toBeCloseTo(1, 1);
  expect(sharesAt(0.8)).toHaveLength(0);
  expect(sharesAt(1.2)).toHaveLength(5);
});

test("who does not attack has no mark", () => {
  expect(blowsOf(doing({ kind: "rest", steps: stepsIn(1) }, 1))).toEqual([]);
});

test("a mine has a mark only after somebody lights it", () => {
  expect(blowsOfMine(mine(null))).toEqual([]);
  expect(blowsOfMine(mine(MINE.fuseSeconds / 2))).toMatchObject([
    { shape: { radius: MINE.radius }, moment: { fill: 0.5 } },
  ]);
});
