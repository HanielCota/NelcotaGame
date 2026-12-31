import { expect, test } from "bun:test";

import { callWhirlwind, stepWhirlwind } from "../combat/called/whirlwind";
import { distanceToArea, type GroundPoint, metersBetween, pointAhead } from "../geometry/shapes";
import { PLACES, RANCH } from "../map/places";
import { hasFloor } from "../movement/floor";
import { isInsideSolid } from "../movement/solids";
import { PHASES } from "../phase";
import { placePlayer } from "../players/player";
import { RUN_METERS_PER_SECOND, SPRINT_METERS_PER_SECOND } from "../players/step-player";
import { stepsIn } from "../time";
import { ATTACKS } from "./attacks/attacks";
import { type Enemy, ENEMY_LIFE, hangEnemy, speedOf } from "./enemy";
import { type EnemyDeed, growEnemies, Horde } from "./horde";
import { placeEnemies } from "./perches";
import { ENEMIES, type EnemyKind } from "./traits";

/** Open ground, with nothing to bump into. */
const FIELD: GroundPoint = PLACES.stoneCircle;

/** One enemy on its feet in the open field, already in the fight. */
function standing(kind: EnemyKind, more: Partial<Enemy> = {}): Enemy {
  const enemy = hangEnemy({
    id: "enemy-0-0",
    kind,
    phase: 1,
    perch: { ...FIELD, height: 2 },
    home: FIELD,
    heading: 0,
  });

  return { ...enemy, height: 0, action: { kind: "chase", steps: 0 }, ...more };
}

function run(horde: Horde, seconds: number, preys: readonly GroundPoint[]): EnemyDeed[] {
  return Array.from({ length: stepsIn(seconds) }, () => horde.step(preys)).flat();
}

function firstOf(horde: Horde): Enemy {
  const [enemy] = horde.enemies;

  if (enemy === undefined) {
    throw new Error("The horde is empty.");
  }

  return enemy;
}

/** Where the attack that it announces goes. */
function targetOf(horde: Horde): GroundPoint {
  const { action } = firstOf(horde);

  if (action.kind !== "windup") {
    throw new Error("It is not about to attack.");
  }

  return action.target;
}

test("a ripe fruit keeps its starting state until somebody approaches its landing", () => {
  const horde = new Horde(growEnemies(3));
  const fruit = firstOf(horde);

  run(horde, 1, []);
  expect(firstOf(horde)).toBe(fruit);

  horde.step([fruit.home]);
  expect(firstOf(horde).action.kind).toBe("falling");
});

test("every cashew lands on free ground, away from the ranch", () => {
  const enemies = placeEnemies(1);

  expect(enemies.length).toBeGreaterThan(20);
  expect(new Set(enemies.map(({ id }) => id)).size).toBe(enemies.length);
  expect(enemies.filter(({ home }) => !hasFloor(home))).toEqual([]);
  expect(enemies.filter(({ home, radius }) => isInsideSolid(home, radius))).toEqual([]);
  expect(enemies.filter(({ home }) => distanceToArea(RANCH, home.x, home.z) <= 0)).toEqual([]);
});

test("nobody falls from the trees while nobody is near", () => {
  const horde = new Horde(growEnemies(1));

  expect(run(horde, 3, [PLACES.ranch])).toEqual([]);
  expect(horde.readTargets().filter(({ kind }) => !ENEMIES[kind].isBoss)).toEqual([]);
});

test("the fruits fall when somebody passes, wake up on the ground and attack", () => {
  const horde = new Horde(growEnemies(1));
  const first = firstOf(horde);
  const deeds = run(horde, 6, [pointAhead(first.home, 0, 3)]).filter(({ foe }) => foe === first.id);

  expect(deeds.map(({ kind }) => kind).slice(0, 3)).toEqual([
    "branchShaken",
    "enemyLanded",
    "blast",
  ]);
});

test("the ripe cashew leaps to where the person was when it warned", () => {
  const { damage } = ENEMIES.cashew;
  const { windupSeconds, seconds } = ATTACKS.pounce;
  const horde = new Horde([standing("cashew")]);
  const prey = pointAhead(FIELD, 0, 3);

  horde.step([prey]);

  const escaped = pointAhead(FIELD, 1.5, 9);
  const deeds = run(horde, windupSeconds + seconds + 0.1, [escaped]);

  expect(deeds).toHaveLength(1);
  expect(deeds[0]).toMatchObject({ kind: "blast", attack: "pounce", damage });
  expect(deeds[0]?.x).toBeCloseTo(prey.x, 3);
  expect(deeds[0]?.z).toBeCloseTo(prey.z, 3);
  expect(firstOf(horde).height).toBe(0);
});

test("the green cashew throws from its place, and backs off from who is too close", () => {
  const thrower = new Horde([standing("greenNut")]);
  const deeds = run(thrower, 1.5, [pointAhead(FIELD, 0, 7)]);

  expect(deeds.map(({ kind }) => kind)).toEqual(["blast"]);
  expect(firstOf(thrower)).toMatchObject(FIELD);

  const shy = new Horde([standing("greenNut")]);
  const close = pointAhead(FIELD, 0, 2);

  run(shy, 0.5, [close]);

  expect(Math.hypot(firstOf(shy).x - close.x, firstOf(shy).z - close.z)).toBeGreaterThan(3);
});

test("it goes after who is closest, whoever they are", () => {
  const horde = new Horde([standing("cashew")]);

  run(horde, 0.5, [pointAhead(FIELD, Math.PI / 2, 10), pointAhead(FIELD, -Math.PI / 2, 7)]);

  expect(firstOf(horde).x).toBeLessThan(FIELD.x);
});

test("it forgets who runs away, goes home and gets its health back", () => {
  const away = pointAhead(FIELD, 0, 6);
  const horde = new Horde([standing("cashew", { ...away, health: 10 })]);

  run(horde, 10, []);

  expect(Math.hypot(firstOf(horde).x - FIELD.x, firstOf(horde).z - FIELD.z)).toBeLessThan(1.6);
  expect(firstOf(horde)).toMatchObject({ health: ENEMIES.cashew.health, action: { kind: "calm" } });
});

test("a strong blow hurts, pushes away and breaks the attack that was coming", () => {
  const horde = new Horde([standing("cashew")]);
  const from = pointAhead(FIELD, 0, 2);

  run(horde, 0.2, [from]);

  expect(firstOf(horde).action.kind).toBe("windup");
  expect(horde.hurt("enemy-0-0", { who: "ana", strike: "spin", damage: 22, from })).toBeNull();

  run(horde, 0.1, [from]);

  expect(firstOf(horde)).toMatchObject({
    health: ENEMIES.cashew.health - 22,
    action: { kind: "hurt" },
  });
  expect(firstOf(horde).z).toBeLessThan(FIELD.z);
});

test("a common cut stops who walks, but not who is already about to attack", () => {
  const from = pointAhead(FIELD, 0, 2);
  const blow = { who: "ana", strike: "swing", damage: 10, from } as const;
  const walking = new Horde([standing("cashew")]);
  const warning = new Horde([standing("cashew")]);

  walking.hurt("enemy-0-0", blow);
  run(warning, 0.2, [from]);
  warning.hurt("enemy-0-0", blow);

  expect(firstOf(walking).action.kind).toBe("hurt");
  expect(firstOf(warning)).toMatchObject({
    health: ENEMIES.cashew.health - 10,
    action: { kind: "windup" },
  });
});

test("the last blow defeats it once, and then nothing reaches it", () => {
  const horde = new Horde([standing("greenNut")]);
  const blow = {
    who: "ana",
    strike: "dash",
    damage: ENEMIES.greenNut.health,
    from: pointAhead(FIELD, 0, 2),
  } as const;

  expect(horde.hurt("enemy-0-0", blow)).toMatchObject({ id: "enemy-0-0", health: 0 });
  expect(horde.hurt("enemy-0-0", blow)).toBeNull();
  expect(horde.readTargets()).toEqual([]);
});

test("a blow on who is not an enemy changes nothing", () => {
  const horde = new Horde([standing("cashew")]);
  const before = horde.enemies;

  expect(
    horde.hurt("dummy-0", { who: "ana", strike: "swing", damage: 10, from: FIELD }),
  ).toBeNull();
  expect(horde.enemies).toBe(before);
});

test("a new fruit grows only when nobody is looking", () => {
  const horde = new Horde([standing("cashew", { action: { kind: "gone", steps: 0 } })]);

  run(horde, 60, [pointAhead(FIELD, 0, 5)]);

  expect(firstOf(horde).action.kind).toBe("gone");

  run(horde, 1, []);

  expect(firstOf(horde)).toMatchObject({
    action: { kind: "hanging" },
    height: 2,
    health: ENEMIES.cashew.health,
  });

  // Before it is grown, it does not fall on anybody.
  run(horde, ENEMY_LIFE.growing - 1.1, [FIELD]);

  expect(firstOf(horde).action.kind).toBe("hanging");
});

test("the wind lifts them, and they come down when it ends", () => {
  const horde = new Horde([standing("cashew")]);
  const caller = placePlayer(pointAhead(FIELD, Math.PI, 1.5));
  let wind = callWhirlwind("skill-1", "ana", caller);
  let highest = 0;

  for (let next = stepWhirlwind(wind, []); next !== null; next = stepWhirlwind(wind, [])) {
    horde.blow(wind, next);
    horde.step([]);
    highest = Math.max(highest, firstOf(horde).height);
    wind = next;

    expect(Math.abs(firstOf(horde).heading)).toBeLessThanOrEqual(Math.PI);
  }

  horde.blow(wind, null);

  expect(highest).toBeGreaterThan(1.2);
  expect(run(horde, 2, []).map(({ kind }) => kind)).toEqual(["enemyLanded"]);
  expect(firstOf(horde).height).toBe(0);
});

test("the wind does not take who leaps over the water, or they would fall in it", () => {
  const overWater = { x: -31, z: 6 };
  const leap = {
    kind: "attack",
    steps: 1,
    attack: "pounce",
    from: overWater,
    target: FIELD,
    left: 0,
  } as const;
  const horde = new Horde([standing("cashew", { ...overWater, action: leap })]);
  const wind = { ...callWhirlwind("skill-1", "ana", placePlayer(FIELD)), ...overWater };

  horde.blow(wind, wind);

  expect(firstOf(horde).action.kind).toBe("attack");
});

test("two of them never stand in the same place", () => {
  const horde = new Horde([
    standing("cashew"),
    standing("cashew", { id: "enemy-0-1", x: FIELD.x + 0.1 }),
  ]);

  run(horde, 1, []);

  const [one, other] = horde.enemies;

  expect(
    Math.hypot(Number(one?.x) - Number(other?.x), Number(one?.z) - Number(other?.z)),
  ).toBeGreaterThan(0.95);
});

test("it goes around what stands in the way", () => {
  const home = { x: 15.9, z: 16.3 }; // behind a bench of the bandstand
  const prey = { x: 12.6, z: 20.2 };
  const horde = new Horde([standing("cashew", { ...home, home })]);

  expect(run(horde, 5, [prey]).map(({ kind }) => kind)).toContain("blast");
});

test("the bomb runs to somebody, warns around itself and goes away with the blast", () => {
  const { damage } = ENEMIES.bombCashew;
  const { windupSeconds, farthest } = ATTACKS.explosion;
  const horde = new Horde([standing("bombCashew")]);
  const prey = pointAhead(FIELD, 0, 5);
  const deeds = run(horde, 1.2, [prey]);
  const warned = firstOf(horde);

  expect(deeds).toEqual([]);
  expect(warned.action).toMatchObject({ kind: "windup", target: { x: warned.x, z: warned.z } });
  expect(metersBetween(warned, prey)).toBeLessThan(farthest);

  const [blast, ...others] = run(horde, windupSeconds + 0.2, [prey]);

  expect(others).toEqual([]);
  expect(blast).toMatchObject({ kind: "blast", attack: "explosion", damage, x: warned.x });
  expect(horde.readTargets()).toEqual([]);
  expect(run(horde, 5, [prey])).toEqual([]);
});

test("a bomb that falls to a blow before the end of its fuse does not blow up", () => {
  const horde = new Horde([standing("bombCashew")]);
  const prey = pointAhead(FIELD, 0, 1);

  run(horde, 0.3, [prey]);

  expect(firstOf(horde).action.kind).toBe("windup");
  expect(
    horde.hurt("enemy-0-0", { who: "ana", strike: "swing", damage: 45, from: prey }),
  ).not.toBeNull();
  expect(run(horde, 3, [prey])).toEqual([]);
});

test("a strong blow puts out the fuse, which has to burn again from the start", () => {
  const horde = new Horde([standing("bombCashew")]);
  const prey = pointAhead(FIELD, 0, 1);

  run(horde, ATTACKS.explosion.windupSeconds - 0.1, [prey]);
  horde.hurt("enemy-0-0", { who: "ana", strike: "spin", damage: 22, from: prey });

  expect(run(horde, 0.5, [prey])).toEqual([]);
  expect(firstOf(horde).health).toBe(ENEMIES.bombCashew.health - 22);
});

test("who sprints leaves a bomb behind in every phase, and who only walks does not in the last one", () => {
  const speeds = PHASES.map((phase) =>
    speedOf({ kind: "bombCashew", phase, chillSteps: 0, slowSteps: 0, sunkSteps: 0 }),
  );

  expect(Math.max(...speeds)).toBeLessThan(SPRINT_METERS_PER_SECOND);
  expect(speeds[0]).toBeLessThan(RUN_METERS_PER_SECOND);
  expect(speeds[2]).toBeGreaterThan(RUN_METERS_PER_SECOND);
});

test("each phase brings one more to the trees with room for it", () => {
  const [first = 0, second = 0, third = 0] = PHASES.map((phase) => placeEnemies(phase).length);

  expect(first).toBeGreaterThan(40);
  expect(second).toBeGreaterThan(first + 5);
  expect(third).toBeGreaterThan(second + 5);
});

test.each(PHASES)("in phase %i the green cashew throws ahead of who runs", (phase) => {
  const horde = new Horde([standing("greenNut", { phase })]);
  const prey = pointAhead(FIELD, 0, 6);

  horde.step([{ ...prey, pace: { x: RUN_METERS_PER_SECOND, z: 0 } }]);

  expect(targetOf(horde).x - prey.x).toBeGreaterThanOrEqual(2);
});

test("each phase brings a cashew that the one before did not have", () => {
  const [first = new Set(), second = new Set(), third = new Set()] = PHASES.map(
    (phase) => new Set(placeEnemies(phase).map(({ kind }) => kind)),
  );

  expect(second.difference(first)).toEqual(new Set<EnemyKind>(["shieldCashew", "thornNut"]));
  expect(third.difference(second)).toEqual(new Set<EnemyKind>(["healerNut"]));
});

test("the roller crosses the field past who it wants to hit, and stops where it ends", () => {
  const horde = new Horde([standing("rollerCashew")]);
  const prey = pointAhead(FIELD, 0, 5);
  const { windupSeconds, seconds } = ATTACKS.roll;
  const blasts = run(horde, windupSeconds + seconds + 0.1, [prey]);

  expect(blasts.length).toBeGreaterThan(1);
  expect(new Set(blasts.map(({ kind }) => kind))).toEqual(new Set(["blast"]));
  expect(firstOf(horde).z).toBeGreaterThan(prey.z + 2);
  expect(firstOf(horde).action.kind).toBe("rest");
});

test("the trees hold almost as many who fight from far as who comes close, and a few bombs", () => {
  const kinds = placeEnemies(1).map(({ kind }) => kind);
  const count = (wanted: EnemyKind): number => kinds.filter((kind) => kind === wanted).length;

  expect(count("greenNut")).toBeGreaterThanOrEqual(count("cashew"));
  expect(count("bombCashew")).toBeGreaterThanOrEqual(4);
  expect(count("bombCashew")).toBeLessThan(count("cashew"));
});

test("who is defeated in the middle of a leap falls to the ground", () => {
  const horde = new Horde([
    standing("kingCashew", { height: 3.6, health: 0, action: { kind: "dying", steps: 0 } }),
  ]);
  const heights = Array.from({ length: stepsIn(0.8) }, () => {
    horde.step([]);

    return firstOf(horde).height;
  });

  expect(heights).toEqual(heights.toSorted((one, other) => other - one));
  expect(heights[0]).toBeGreaterThan(3.5);
  expect(heights.at(-1)).toBe(0);
});
