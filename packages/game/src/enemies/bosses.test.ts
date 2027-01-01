import { describe, expect, test } from "bun:test";

import { callWhirlwind, stepWhirlwind } from "../combat/called/whirlwind";
import { type GroundPoint, metersBetween, pointAhead } from "../geometry/shapes";
import { BANDSTAND } from "../map/landmarks";
import { isHome, landOf } from "../map/lands/lands";
import { MINE, PLACES, QUARRY, RANCH, STONE_CIRCLE } from "../map/places";
import { terrainAt } from "../map/terrain";
import { BODY_RADIUS } from "../movement/body";
import { hasFloor } from "../movement/floor";
import { isInsideSolid } from "../movement/solids";
import { PHASES } from "../phase";
import { placePlayer } from "../players/player";
import { RUN_METERS_PER_SECOND, SPRINT_METERS_PER_SECOND } from "../players/step-player";
import { STEPS_PER_SECOND, stepsIn } from "../time";
import type { AttackKind } from "./attacks/attacks";
import { chooseAttack, type Prey } from "./attacks/choose-attack";
import { BOSSES, bossesOf, hangLastBoss, hideLastBoss, placeMiniBosses } from "./bosses";
import { type Enemy, ENEMY_LIFE, hangEnemy, restSeconds, warningSeconds } from "./enemy";
import { type EnemyDeed, Horde } from "./horde";
import { LEASH_METERS } from "./leash";
import { placeEnemies } from "./perches";
import { type BossKind, ENEMIES } from "./traits";

/** Open ground, with nothing to bump into. */
const FIELD: GroundPoint = PLACES.stoneCircle;
const ID = "mini-boss-0";

/** One boss in the open field, already in the fight. */
function guard(kind: BossKind, more: Partial<Enemy> = {}): Horde {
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

test.each(PHASES.flatMap(placeMiniBosses))(
  "the $kind of the phase $phase stands on free ground, awake and with all its health",
  (boss) => {
    expect(hasFloor(boss.home)).toBe(true);
    expect(isInsideSolid(boss.home, boss.radius)).toBe(false);
    expect(isHome(boss)).toBe(false);
    expect(boss).toMatchObject({ height: 0, action: { kind: "calm" }, isAngry: false });
    expect(boss.health).toBeGreaterThanOrEqual(ENEMIES[boss.kind].health);
  },
);

test.each(PHASES.flatMap(placeMiniBosses))(
  "the $kind of the phase $phase does not notice who has just arrived in a place",
  (boss) => {
    const nearest = Math.min(
      ...Object.values(landOf(boss.phase).places).map((place) => metersBetween(place, boss)),
    );

    expect(nearest).toBeGreaterThan(ENEMIES[boss.kind].sight);
  },
);

test.each(PHASES)(
  "in the phase %i no cashew falls on a mini boss, and no two fight together",
  (phase) => {
    const bosses = placeMiniBosses(phase);
    const gaps = bosses.flatMap((boss) =>
      placeEnemies(1).map(({ home, radius }) => metersBetween(home, boss) - radius - boss.radius),
    );
    const apart = bosses.flatMap((one) =>
      bosses.filter((other) => other !== one).map((other) => metersBetween(one, other)),
    );

    expect(Math.min(...gaps)).toBeGreaterThan(0);
    expect(Math.min(...apart)).toBeGreaterThan(20);
  },
);

function findBossIn(bosses: readonly Enemy[], kind: BossKind): Enemy {
  const found = bosses.find((boss) => boss.kind === kind);

  if (found === undefined) {
    throw new Error(`Nobody placed the boss "${kind}".`);
  }

  return found;
}

test("the stone cashew fights in the middle of the quarry, far from everybody else", () => {
  const bosses = placeMiniBosses(1);
  const stone = findBossIn(bosses, "stoneCashew");
  const others = bosses.filter((boss) => boss !== stone);
  const around = Array.from({ length: 36 }, (_, turn) =>
    pointAhead(stone, (turn * Math.PI) / 18, 8),
  );

  expect(metersBetween(stone, QUARRY)).toBeLessThan(2);
  expect(around.filter(({ x, z }) => terrainAt(x, z).path > 0)).toEqual([]);
  expect(metersBetween(stone, BANDSTAND)).toBeGreaterThan(LEASH_METERS);
  expect(metersBetween(stone, RANCH) - RANCH.radiusX).toBeGreaterThan(LEASH_METERS);
  expect(metersBetween(stone, STONE_CIRCLE) - STONE_CIRCLE.radiusX).toBeGreaterThan(LEASH_METERS);
  expect(Math.min(...others.map((other) => metersBetween(stone, other)))).toBeGreaterThan(
    LEASH_METERS * 2,
  );
});

test("the golden cashew fights in front of his mine, far from everybody else", () => {
  const bosses = placeMiniBosses(1);
  const golden = findBossIn(bosses, "goldCashew");
  const others = bosses.filter((boss) => boss !== golden);
  const around = Array.from({ length: 36 }, (_, turn) =>
    pointAhead(golden, (turn * Math.PI) / 18, 6),
  );

  expect(metersBetween(golden, MINE)).toBeLessThan(2);
  expect(around.filter(({ x, z }) => terrainAt(x, z).path > 0)).toEqual([]);
  expect(around.filter(({ x, z }) => terrainAt(x, z).water < 0)).toEqual([]);
  expect(metersBetween(golden, STONE_CIRCLE) - STONE_CIRCLE.radiusX).toBeGreaterThan(LEASH_METERS);
  expect(Math.min(...others.map((other) => metersBetween(golden, other)))).toBeGreaterThan(
    LEASH_METERS * 2,
  );
});

test("a mini boss waits until somebody comes close, and then attacks", () => {
  const horde = new Horde(placeMiniBosses(1).slice(0, 1));
  const home = only(horde);

  expect(run(horde, 3, [pointAhead(home, Math.PI, 8.5)])).toEqual([]);
  expect(run(horde, 3, [pointAhead(home, Math.PI, 5)]).map(({ kind }) => kind)).toContain("blast");
});

test("a blow hurts a mini boss without pushing it or breaking its attack", () => {
  const horde = guard("stoneCashew");
  const prey = pointAhead(FIELD, 0, 3);

  run(horde, 0.2, [prey]);
  horde.hurt(ID, { who: "ana", strike: "skySword", damage: 50, from: prey });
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
  const prey = pointAhead(FIELD, 0, 3);
  const blow = { who: "ana", strike: "swing", from: prey } as const;

  horde.hurt(ID, { ...blow, damage: health / 2 - 1 });

  expect(horde.step([prey])).toEqual([]);

  horde.hurt(ID, { ...blow, damage: 1 });

  expect(horde.step([prey])).toEqual([{ kind: "enraged", foe: ID, ...FIELD }]);

  const angry = only(horde);

  expect(run(horde, ENEMY_LIFE.roaring - 0.1, [prey])).toEqual([]);
  expect(run(horde, 6, [prey]).map(({ kind }) => kind)).not.toContain("enraged");
  expect(warningSeconds("quake", angry)).toBeLessThan(warningSeconds("quake", calm));
  expect(restSeconds(angry)).toBeLessThan(restSeconds(calm));
});

test("left alone, it gets its health back and forgets that it was angry", () => {
  const horde = guard("stoneCashew", { health: 100, isAngry: true });

  run(horde, 10, []);

  expect(only(horde)).toMatchObject({ health: ENEMIES.stoneCashew.health, isAngry: false });
});

test("a defeated mini boss never comes back in the same phase", () => {
  const horde = guard("queenNut", { action: { kind: "gone", steps: 0 }, health: 0, isAngry: true });

  run(horde, 600, []);

  expect(only(horde).action.kind).toBe("gone");
});

/** The attacks of one boss, in order, with the steps that it rested before each one. */
function watchAttacks(
  horde: Horde,
  seconds: number,
  preys: readonly Prey[],
): { attack: AttackKind; restedSteps: number; target: GroundPoint }[] {
  const seen: ReturnType<typeof watchAttacks> = [];
  let restedSteps = 0;

  for (let step = 0; step < stepsIn(seconds); step += 1) {
    const { attacksDone } = only(horde);

    horde.step(preys);

    const { action, attacksDone: done } = only(horde);

    restedSteps += action.kind === "rest" ? 1 : 0;

    if (action.kind === "windup" && done > attacksDone) {
      seen.push({ attack: action.attack, restedSteps, target: action.target });
      restedSteps = 0;
    }
  }

  return seen;
}

describe("the attacks of a boss", () => {
  const { attacks } = ENEMIES.stoneCashew;
  const stone = { feet: 0.8, attacks, lastAttack: null };
  const prey = pointAhead(FIELD, 0, 3);

  test.each([
    [1, false, 2],
    [1, true, 3],
    [2, false, 2],
    [3, false, 3],
    [3, true, 4],
  ] as const)("in phase %i, angry: %p, come %i times before it rests", (phase, isAngry, row) => {
    const seconds = 30;
    const outburstWait = stepsIn(seconds); // a great moment would break the row
    const horde = guard("stoneCashew", { phase, isAngry, outburstWait });
    const rested = watchAttacks(horde, seconds, [prey])
      .map(({ restedSteps }, index) => ({ restedSteps, index }))
      .filter(({ restedSteps }) => restedSteps > 0)
      .map(({ index }) => index);

    expect(rested.length).toBeGreaterThan(1);
    expect(rested).toEqual(rested.map((_, index) => (index + 1) * row));
  });

  test("are never the same twice in a row, also without a rest between them", () => {
    const done = watchAttacks(guard("kingCashew"), 60, [prey]).map(({ attack }) => attack);

    expect(done.length).toBeGreaterThan(10);
    expect(done.filter((attack, index) => attack === done[index - 1])).toEqual([]);
  });

  test("go ahead of who runs, but not so far that who stops gets hit for sure", () => {
    const far = pointAhead(FIELD, 0, 7);
    const inRow = { attacksDone: 1 };
    const [still] = watchAttacks(guard("queenNut", inRow), 0.1, [far]);
    const [running] = watchAttacks(guard("queenNut", inRow), 0.1, [
      { ...far, pace: { x: RUN_METERS_PER_SECOND, z: 0 } },
    ]);

    expect(still?.target).toEqual(far);
    expect(Number(running?.target.x) - far.x).toBeGreaterThan(2);
    expect(Number(running?.target.x) - far.x).toBeLessThanOrEqual(4);
    expect(running?.target.z).toBeCloseTo(far.z);
  });

  test("go one in three times to who fights from the farthest", () => {
    const close = pointAhead(FIELD, 0, 4);
    const far = pointAhead(FIELD, Math.PI, 8);
    const targets = watchAttacks(guard("queenNut"), 20, [close, far]);
    const isAtFar = targets.map(({ target }) => metersBetween(target, far) < 1);

    expect(isAtFar.length).toBeGreaterThan(5);
    expect(isAtFar.slice(0, 6)).toEqual([false, false, true, false, false, true]);
  });

  test("prefer what catches more people, and still are everything that it knows", () => {
    const around = Array.from({ length: 4 }, (_, index) =>
      pointAhead(FIELD, (index * Math.PI) / 2, 3.2),
    );
    const count = (preys: readonly GroundPoint[], wanted: AttackKind): number =>
      Array.from({ length: 400 }, (_, attacksDone) =>
        chooseAttack({ ...FIELD, ...stone, attacksDone }, pointAhead(FIELD, 0, 3.2), preys),
      ).filter((attack) => attack === wanted).length;

    // The cracks go only to one side, and the quake to all of them.
    expect(count(around, "quake")).toBeGreaterThan(count(around, "cracks") * 1.5);
    expect(count(around, "cracks")).toBeGreaterThan(20);
    expect(count(around, "rockfall")).toBeGreaterThan(20);
  });
});

describe("a boss that goes after somebody", () => {
  test("runs when they are far, and walks when they are close", () => {
    const speedTo = (meters: number): number => {
      const horde = guard("stoneCashew", { action: { kind: "chase", steps: 0 } });

      horde.step([pointAhead(FIELD, Math.PI / 2, meters)]);

      return metersBetween(only(horde), FIELD) * STEPS_PER_SECOND;
    };

    expect(speedTo(5)).toBeCloseTo(ENEMIES.stoneCashew.speed);
    expect(speedTo(12)).toBeGreaterThan(ENEMIES.stoneCashew.speed * 1.4);
  });

  test("never catches who sprints, in any phase", () => {
    const paces = PHASES.flatMap((phase) =>
      BOSSES.map((kind) => {
        const horde = guard(kind, { phase, action: { kind: "chase", steps: 0 } });

        horde.step([pointAhead(FIELD, Math.PI / 2, 15)]);

        return metersBetween(only(horde), FIELD) * STEPS_PER_SECOND;
      }),
    );

    expect(Math.max(...paces)).toBeGreaterThan(RUN_METERS_PER_SECOND);
    expect(Math.max(...paces)).toBeLessThan(SPRINT_METERS_PER_SECOND);
  });
});

test("every boss of the game stands in some phase", () => {
  expect(new Set(PHASES.flatMap(bossesOf))).toEqual(new Set(BOSSES));
});

describe("the last boss", () => {
  const steps = stepsIn(ENEMY_LIFE.growing);

  test.each(PHASES.filter((phase) => !ENEMIES[hangLastBoss(phase).kind].isRooted))(
    "of the phase %i lands on free ground, away from who has just arrived",
    (phase) => {
      const { home, radius } = hangLastBoss(phase);

      expect(hasFloor(home)).toBe(true);
      expect(isInsideSolid(home, radius)).toBe(false);
      expect(metersBetween(home, landOf(phase).places.stoneCircle)).toBeGreaterThan(
        radius + BODY_RADIUS + 1,
      );
    },
  );

  test("does not come by himself, no matter how long the match is", () => {
    const horde = new Horde([hideLastBoss(1)]);

    run(horde, 400, []);

    expect(only(horde).action.kind).toBe("gone");
  });

  test("called, he waits in his tree and falls when somebody enters the circle", () => {
    const horde = new Horde([hideLastBoss(1)]);

    horde.callLast();
    run(horde, 5, [PLACES.lagoon]);

    expect(only(horde)).toMatchObject({ action: { kind: "hanging" } });

    const deeds = run(horde, 6, [PLACES.stoneCircle]);

    expect(deeds.map(({ kind }) => kind)).toContain("blast");
    expect(only(horde).health).toBe(ENEMIES.kingCashew.health);
  });

  test("a second call does not bring back who already came", () => {
    const horde = new Horde([{ ...hangLastBoss(1), health: 10, action: { kind: "chase", steps } }]);

    horde.callLast();

    expect(only(horde)).toMatchObject({ health: 10, action: { kind: "chase" } });
  });

  test.each(PHASES)("of the phase %i is stronger than every mini boss", (phase) => {
    const { health, damage } = ENEMIES[hangLastBoss(phase).kind];
    const others = placeMiniBosses(phase).map(({ kind }) => ENEMIES[kind]);

    expect(health).toBeGreaterThan(Math.max(...others.map((other) => other.health)));
    expect(damage).toBeGreaterThan(Math.max(...others.map((other) => other.damage)));
  });
});
