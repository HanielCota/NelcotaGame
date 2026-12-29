import { describe, expect, test } from "bun:test";

import { callWhirlwind, stepWhirlwind } from "../combat/whirlwind";
import { distanceToArea, type GroundPoint, pointAhead } from "../geometry/shapes";
import { PLACES, RANCH } from "../map/places";
import { BODY_RADIUS } from "../movement/body";
import { hasFloor } from "../movement/floor";
import { isInsideSolid } from "../movement/solids";
import { placePlayer } from "../players/player";
import { stepsIn } from "../time";
import { hangKing, hideKing, placeMiniBosses } from "./bosses";
import {
  ENEMIES,
  type Enemy,
  ENEMY_LIFE,
  hangEnemy,
  landingsOf,
  type MiniBossKind,
  restSeconds,
  warningSeconds,
} from "./enemy";
import { type EnemyDeed, Horde } from "./horde";
import { placeEnemies } from "./perches";

/** Open ground, with nothing to bump into. */
const FIELD: GroundPoint = PLACES.stoneCircle;
const ID = "mini-boss-0";

/** One mini boss in the open field, already in the fight. */
function guard(kind: MiniBossKind, more: Partial<Enemy> = {}): Horde {
  const enemy = hangEnemy({
    id: ID,
    kind,
    phase: 1,
    perch: { ...FIELD, height: 0 },
    home: FIELD,
    heading: 0,
  });

  return new Horde([{ ...enemy, action: { kind: "chase", steps: 0 }, ...more }]);
}

function run(horde: Horde, seconds: number, preys: readonly GroundPoint[]): EnemyDeed[] {
  return Array.from({ length: stepsIn(seconds) }, () => horde.step(preys)).flat();
}

function only(horde: Horde): Enemy {
  const [enemy] = horde.enemies;

  if (enemy === undefined) {
    throw new Error("The horde is empty.");
  }

  return enemy;
}

function metersBetween(one: GroundPoint, other: GroundPoint): number {
  return Math.hypot(one.x - other.x, one.z - other.z);
}

/** How many steps passed until each blast. */
function stepsToBlasts(horde: Horde, seconds: number, prey: GroundPoint): number[] {
  return Array.from({ length: stepsIn(seconds) }, (_, step) =>
    horde.step([prey]).some(({ kind }) => kind === "blast") ? [step + 1] : [],
  ).flat();
}

test.each(placeMiniBosses(1))(
  "the $kind stands on free ground, awake and with all its health",
  (boss) => {
    expect(hasFloor(boss.home)).toBe(true);
    expect(isInsideSolid(boss.home, boss.radius)).toBe(false);
    expect(distanceToArea(RANCH, boss.x, boss.z)).toBeGreaterThan(0);
    expect(boss).toMatchObject({ height: 0, action: { kind: "calm" }, isAngry: false });
    expect(boss.health).toBe(ENEMIES[boss.kind].health);
  },
);

test.each(placeMiniBosses(1))(
  "the $kind does not notice who has just arrived in a place",
  (boss) => {
    const nearest = Math.min(...Object.values(PLACES).map((place) => metersBetween(place, boss)));

    expect(nearest).toBeGreaterThan(ENEMIES[boss.kind].sight);
  },
);

test("no cashew falls on a mini boss, and no two mini bosses fight together", () => {
  const bosses = placeMiniBosses(1);
  const gaps = bosses.flatMap((boss) =>
    placeEnemies(1).map(({ home, radius }) => metersBetween(home, boss) - radius - boss.radius),
  );
  const apart = bosses.flatMap((one) =>
    bosses.filter((other) => other !== one).map((other) => metersBetween(one, other)),
  );

  expect(Math.min(...gaps)).toBeGreaterThan(0);
  expect(Math.min(...apart)).toBeGreaterThan(20);
});

test("a mini boss waits until somebody comes close, and then attacks", () => {
  const horde = new Horde(placeMiniBosses(1).slice(0, 1));
  const home = only(horde);

  expect(run(horde, 3, [pointAhead(home, Math.PI, 8.5)])).toEqual([]);
  expect(run(horde, 3, [pointAhead(home, Math.PI, 5)]).map(({ kind }) => kind)).toContain("blast");
});

test("a blow hurts a mini boss without pushing it or breaking its attack", () => {
  const horde = guard("stoneCashew");
  const prey = pointAhead(FIELD, 0, 4);

  run(horde, 0.2, [prey]);
  horde.hurt(ID, { strike: "skySword", damage: 50, from: prey });
  horde.step([prey]);

  expect(only(horde)).toMatchObject({
    ...FIELD,
    height: 0,
    health: ENEMIES.stoneCashew.health - 50,
    action: { kind: "windup" },
  });
});

test("the wind does not lift a mini boss", () => {
  const horde = guard("mudCashew");
  const wind = callWhirlwind("skill-1", "ana", placePlayer(pointAhead(FIELD, Math.PI, 1.5)));

  horde.blow(wind, stepWhirlwind(wind, horde.readHeavy()));

  expect(only(horde)).toMatchObject({ ...FIELD, height: 0, action: { kind: "chase" } });
  expect(horde.readHeavy()).toHaveLength(1);
});

test("with half of its health it roars once, and then warns and rests for less time", () => {
  const { health } = ENEMIES.goldCashew;
  const horde = guard("goldCashew");
  const calm = only(horde);
  const prey = pointAhead(FIELD, 0, 6);
  const blow = { strike: "swing", from: prey } as const;

  horde.hurt(ID, { ...blow, damage: health / 2 - 1 });

  expect(horde.step([prey])).toEqual([]);

  horde.hurt(ID, { ...blow, damage: 1 });

  expect(horde.step([prey])).toEqual([{ kind: "enraged", foe: ID, ...FIELD }]);

  const angry = only(horde);

  expect(run(horde, ENEMY_LIFE.roaring - 0.1, [prey])).toEqual([]);
  expect(run(horde, 6, [prey]).map(({ kind }) => kind)).not.toContain("enraged");
  expect(warningSeconds(angry)).toBeLessThan(warningSeconds(calm));
  expect(restSeconds(angry)).toBeLessThan(restSeconds(calm));
});

test("left alone, it gets its health back and forgets that it was angry", () => {
  const horde = guard("stoneCashew", { health: 100, isAngry: true });

  run(horde, 10, []);

  expect(only(horde)).toMatchObject({ health: ENEMIES.stoneCashew.health, isAngry: false });
});

test("the muddy one leaps three times in a row, and only then rests", () => {
  const { windupSeconds, flightSeconds, restSeconds: rests } = ENEMIES.mudCashew;
  const turn = windupSeconds + flightSeconds;
  const steps = stepsToBlasts(guard("mudCashew"), turn * 4 + rests + 0.5, pointAhead(FIELD, 0, 4));
  const waits = steps.slice(1).map((step, index) => (step - Number(steps[index])) / 60);

  expect(waits).toHaveLength(3);
  expect(waits[0]).toBeCloseTo(turn, 1);
  expect(waits[1]).toBeCloseTo(turn, 1);
  expect(Number(waits[2])).toBeGreaterThan(turn + rests - 0.05);
});

test("the muddy one stops leaping when nobody is there anymore", () => {
  const horde = guard("mudCashew");

  horde.step([pointAhead(FIELD, 0, 4)]);

  expect(run(horde, 1.5, []).map(({ kind }) => kind)).toEqual(["blast"]);
});

test("the nuts of the queen fall together, with room for a person between them", () => {
  const { blastRadius, nutsAround } = ENEMIES.queenNut;
  const prey = pointAhead(FIELD, 0, 7);
  const deeds = run(guard("queenNut"), 1.8, [prey]);
  const nuts = landingsOf("queenNut", prey);
  const gaps = nuts.flatMap((nut, index) =>
    nuts.slice(index + 1).map((other) => metersBetween(nut, other)),
  );

  expect(deeds).toHaveLength(nutsAround + 1);
  expect(deeds[0]).toMatchObject({ kind: "blast", ...prey });
  expect(Math.min(...gaps)).toBeGreaterThan((blastRadius + BODY_RADIUS) * 2);
});

test("a defeated mini boss takes minutes to come back, on its feet", () => {
  const { returnSeconds, health } = ENEMIES.queenNut;
  const horde = guard("queenNut", { action: { kind: "gone", steps: 0 }, health: 0, isAngry: true });

  run(horde, returnSeconds - 1, []);

  expect(only(horde).action.kind).toBe("gone");

  run(horde, 1.1, []);

  expect(only(horde)).toMatchObject({ health, isAngry: false, action: { kind: "calm" } });
});

describe("the king", () => {
  const steps = stepsIn(ENEMY_LIFE.growing);

  test("lands on free ground, away from who has just arrived at the stone circle", () => {
    const { home, radius } = hangKing(1);

    expect(hasFloor(home)).toBe(true);
    expect(isInsideSolid(home, radius)).toBe(false);
    expect(metersBetween(home, PLACES.stoneCircle)).toBeGreaterThan(radius + BODY_RADIUS + 1);
  });

  test("does not come by himself, no matter how long the match is", () => {
    const horde = new Horde([hideKing(1)]);

    run(horde, 400, []);

    expect(only(horde).action.kind).toBe("gone");
  });

  test("called, he waits in his tree and falls when somebody enters the circle", () => {
    const horde = new Horde([hideKing(1)]);

    horde.callKing();
    run(horde, 5, [PLACES.lagoon]);

    expect(only(horde)).toMatchObject({ action: { kind: "hanging" } });

    const deeds = run(horde, 6, [PLACES.stoneCircle]);

    expect(deeds.map(({ kind }) => kind)).toContain("blast");
    expect(only(horde).health).toBe(ENEMIES.kingCashew.health);
  });

  test("a second call does not bring back who already came", () => {
    const horde = new Horde([{ ...hangKing(1), health: 10, action: { kind: "chase", steps } }]);

    horde.callKing();

    expect(only(horde)).toMatchObject({ health: 10, action: { kind: "chase" } });
  });

  test("is stronger than every mini boss", () => {
    const { health, damage } = ENEMIES.kingCashew;
    const others = placeMiniBosses(1).map(({ kind }) => ENEMIES[kind]);

    expect(health).toBeGreaterThan(Math.max(...others.map((other) => other.health)));
    expect(damage).toBeGreaterThan(Math.max(...others.map((other) => other.damage)));
  });
});
