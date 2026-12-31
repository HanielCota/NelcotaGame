import { expect, test } from "bun:test";

import { turnBetween } from "../../geometry/blend";
import { type GroundPoint, headingTo, metersBetween, pointAhead } from "../../geometry/shapes";
import { PLACES } from "../../map/places";
import { stepsIn } from "../../time";
import { ATTACKS } from "../attacks/attacks";
import type { Prey } from "../attacks/choose-attack";
import { type Enemy, fullHealthOf, hangEnemy } from "../enemy";
import { Horde } from "../horde";
import { ENEMIES, type EnemyKind } from "../traits";
import { surround } from "./tactics";

const FIELD: GroundPoint = PLACES.stoneCircle;
const MENDED_SHARE = 0.35;

function standing(
  id: string,
  kind: EnemyKind,
  place: GroundPoint,
  more: Partial<Enemy> = {},
): Enemy {
  const enemy = hangEnemy({
    id,
    kind,
    phase: 1,
    perch: { ...place, height: 0 },
    home: FIELD,
    heading: 0,
  });

  return { ...enemy, action: { kind: "chase", steps: 0 }, ...more };
}

function run(horde: Horde, seconds: number, preys: readonly Prey[]) {
  return Array.from({ length: stepsIn(seconds) }, () => horde.step(preys)).flat();
}

function find(horde: Horde, id: string): Enemy {
  const enemy = horde.find(id);

  if (enemy === undefined) {
    throw new Error(`Nobody is called ${id}.`);
  }

  return enemy;
}

test("alone it walks straight to who it fights", () => {
  const prey = pointAhead(FIELD, 0, 6);

  expect(surround(standing("enemy-0-0", "cashew", FIELD), prey, [])).toEqual(prey);
});

test("it goes to where a runner is going, and not to where they are", () => {
  const prey = { ...pointAhead(FIELD, 0, 6), pace: { x: 5, z: 0 } };

  expect(surround(standing("enemy-0-0", "cashew", FIELD), prey, []).x).toBeGreaterThan(prey.x + 2);
});

test("three that come from the same side open a circle around who they fight", () => {
  const prey = pointAhead(FIELD, 0, 7);
  const pack = [0, 1, 2].map((index) =>
    standing(`enemy-0-${index}`, "cashew", pointAhead(FIELD, Math.PI / 2, index - 1)),
  );
  const horde = new Horde(pack);

  run(horde, 2.2, [prey]);

  const sides = horde.enemies.map((enemy) => headingTo(prey, enemy));
  const [one = 0, two = 0, three = 0] = sides;

  // On a straight line they would arrive almost from the same side.
  expect(Math.abs(turnBetween(one, two))).toBeGreaterThan(0.5);
  expect(Math.abs(turnBetween(two, three))).toBeGreaterThan(0.5);
});

test("who sees somebody calls the friends around it, but not the ones that are far", () => {
  const prey = pointAhead(FIELD, 0, 8);
  const calm = { action: { kind: "calm", steps: 0 } } as const;
  const horde = new Horde([
    standing("enemy-0-0", "cashew", FIELD),
    standing("enemy-0-1", "cashew", pointAhead(FIELD, Math.PI, 4), calm),
    standing("enemy-0-2", "cashew", pointAhead(FIELD, Math.PI, 11), calm),
  ]);

  horde.step([prey]);

  expect(metersBetween(find(horde, "enemy-0-1"), prey)).toBeGreaterThan(ENEMIES.cashew.sight);
  expect(find(horde, "enemy-0-1").action.kind).toBe("chase");
  expect(find(horde, "enemy-0-2").action.kind).toBe("calm");
});

test("who throws walks to the side between two throws, at the same distance", () => {
  const prey = pointAhead(FIELD, 0, 6.5);
  const horde = new Horde([standing("enemy-0-0", "greenNut", FIELD)]);
  const { windupSeconds, seconds } = ATTACKS.toss;

  run(horde, windupSeconds + seconds + ENEMIES.greenNut.restSeconds + 0.6, [prey]);

  const moved = find(horde, "enemy-0-0");

  expect(metersBetween(moved, FIELD)).toBeGreaterThan(0.8);
  expect(metersBetween(moved, prey)).toBeCloseTo(6.5, 0);
  expect(Math.abs(turnBetween(moved.heading, headingTo(moved, prey)))).toBeLessThan(0.3);
});

test("a healer gives health back to a friend that is hurt, and never to a boss", () => {
  const prey = pointAhead(FIELD, 0, 9);
  const horde = new Horde([
    standing("enemy-0-0", "healerNut", FIELD),
    standing("enemy-0-1", "cashew", pointAhead(FIELD, 2, 2), { health: 20 }),
    standing("mini-boss-0", "queenNut", pointAhead(FIELD, 4, 4), { health: 20 }),
  ]);
  const deeds = run(horde, ATTACKS.mend.windupSeconds + 0.1, [prey]).filter(
    ({ kind }) => kind === "mended",
  );
  const more = Math.round(fullHealthOf(find(horde, "enemy-0-1")) * MENDED_SHARE);

  expect(deeds).toHaveLength(1);
  expect(deeds[0]).toMatchObject({ foe: "enemy-0-1" });
  expect(find(horde, "enemy-0-1").health).toBeCloseTo(20 + more, 0);
  expect(find(horde, "mini-boss-0").health).toBe(20);
});

test("a strong blow stops the healing", () => {
  const prey = pointAhead(FIELD, 0, 9);
  const horde = new Horde([
    standing("enemy-0-0", "healerNut", FIELD),
    standing("enemy-0-1", "cashew", pointAhead(FIELD, 2, 2), { health: 20 }),
  ]);

  run(horde, 0.5, [prey]);

  expect(find(horde, "enemy-0-0").action).toMatchObject({ kind: "windup", attack: "mend" });

  horde.hurt("enemy-0-0", { who: "ana", strike: "spin", damage: 5, from: prey });

  expect(run(horde, 1, [prey]).filter(({ kind }) => kind === "mended")).toEqual([]);
});

test("who is badly hurt runs to a healer, and stays in the fight when there is none", () => {
  const prey = pointAhead(FIELD, 0, 5);
  const hurt = standing("enemy-0-0", "cashew", FIELD, { health: 10 });
  const healer = standing("enemy-0-1", "healerNut", pointAhead(FIELD, Math.PI, 7), {
    lastAttack: "mend",
  });
  const sheltered = new Horde([hurt, healer]);
  const alone = new Horde([hurt]);

  run(sheltered, 0.5, [prey]);
  run(alone, 0.5, [prey]);

  expect(metersBetween(find(sheltered, "enemy-0-0"), prey)).toBeGreaterThan(6);
  expect(metersBetween(find(alone, "enemy-0-0"), prey)).toBeLessThan(5);
});
