import { expect, test } from "bun:test";

import { ATTACKS, type EnemyAction, MINE, type Phase, stepsIn } from "@nelcota/game";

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
    party: 1,
    part: 1,
    ...FROM,
    radius: 1,
    height: 0,
    heading: 0,
    health: 10,
    push: FROM,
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

const RUSH = { ...NUT_RAIN, attack: "royalRush", target: { x: 0, z: 10 } } as const;

test("a charge is one long mark, however many pieces it hurts in", () => {
  const { windupSeconds } = ATTACKS.royalRush;
  const [mark, ...others] = blowsOf(doing({ kind: "windup", ...RUSH }, windupSeconds / 2));

  expect(others).toEqual([]);
  expect(mark?.shape).toMatchObject({ kind: "lane", ...FROM, meters: 10 });
  expect(mark?.moment.fill).toBeCloseTo(0.5);
});

test("the mark of a charge is full when the body leaves, and fades behind it", () => {
  const rushSeconds = 0.7;
  const momentAt = (seconds: number) =>
    blowsOf(doing({ kind: "attack", ...RUSH }, seconds))[0]?.moment;

  expect(momentAt(0)?.fill).toBe(1);
  expect(momentAt(0)?.sweep?.passed).toBe(0);
  expect(momentAt(rushSeconds / 2)?.sweep?.passed).toBeCloseTo(0.5);
  expect(momentAt(rushSeconds + 0.1)?.sweep?.passed).toBeGreaterThan(1);
  expect(momentAt(rushSeconds + 0.5)).toBeUndefined();
});

test("a guard is called only over the pieces that are about to land", () => {
  const calledAt = (seconds: number) =>
    blowsOf(doing({ kind: "windup", ...RUSH }, seconds))[0]?.moment.sweep?.called;

  expect(calledAt(0)).toBe(0);
  expect(calledAt(ATTACKS.royalRush.windupSeconds)).toBeGreaterThan(0.3);
  expect(calledAt(ATTACKS.royalRush.windupSeconds)).toBeLessThan(1);
});

test("a slide that comes back has one mark for each way", () => {
  const slide = { ...NUT_RAIN, attack: "mudSlide", target: { x: 0, z: 8 } } as const;

  expect(blowsOf(doing({ kind: "windup", ...slide }, 0.3))).toHaveLength(1);
  expect(blowsOf(doing({ kind: "attack", ...slide }, 0.5))).toHaveLength(2);
  expect(blowsOf(doing({ kind: "attack", ...slide }, 0.95))).toHaveLength(1);
});

/** The fists of a king, in the middle of their warning. */
function fistsIn(phase: Phase) {
  const fists = { ...NUT_RAIN, attack: "royalFists" } as const;
  const king = doing({ kind: "windup", ...fists }, 0.3);

  return blowsOf({ ...king, kind: "kingCashew", phase, party: 2 }).map(
    ({ moment }) => moment.isDeadly,
  );
}

test("only a blow that takes most of the health of a person has the double border", () => {
  const early = fistsIn(1);
  const late = fistsIn(5);

  expect(early.length).toBeGreaterThan(0);
  expect(new Set(early)).toEqual(new Set([false]));
  expect(late).toContain(true);
});

test("a charge that takes most of the health has the double border too", () => {
  const rush = doing({ kind: "windup", ...RUSH }, 0.3);
  const deadlyIn = (phase: Phase) =>
    blowsOf({ ...rush, kind: "kingCashew", phase, party: 2 }).map(({ moment }) => moment.isDeadly);

  expect(deadlyIn(1)).toEqual([false]);
  expect(deadlyIn(5)).toEqual([true]);
});

test("only the wave that a rock stops says where it comes from", () => {
  const wave = { ...NUT_RAIN, attack: "shockwave" } as const;
  const waves = blowsOf({ ...doing({ kind: "windup", ...wave }, 1), kind: "stoneCashew" });
  const nuts = blowsOf(doing({ kind: "windup", ...NUT_RAIN }, 0.3));

  expect(waves.map(({ stoppedFrom }) => stoppedFrom)).toEqual([FROM]);
  expect(waves.map(({ moment }) => moment.isDeadly)).toEqual([true]);
  expect(nuts.filter(({ stoppedFrom }) => stoppedFrom !== undefined)).toEqual([]);
});
