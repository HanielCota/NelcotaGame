import { expect, test } from "bun:test";

import { type GroundPoint, metersBetween, pointAhead } from "../geometry/shapes";
import { PLACES } from "../map/places";
import { stepsIn } from "../time";
import { type Enemy, fullHealthOf, hangEnemy } from "./enemy";
import { Horde } from "./horde";
import { LEASH_METERS, watchOf } from "./leash";
import { type EnemyKind } from "./traits";

/** Open ground, with nothing to bump into. */
const FIELD: GroundPoint = PLACES.stoneCircle;

/** Somebody in the fight, this far from their own place. */
function away(kind: EnemyKind, meters: number): Horde {
  const enemy = hangEnemy({
    id: "enemy-0-0",
    kind,
    phase: 1,
    perch: { ...FIELD, height: 0 },
    home: FIELD,
    heading: 0,
  });

  return new Horde([
    {
      ...enemy,
      ...pointAhead(FIELD, 0, meters),
      health: 40,
      isAngry: true, // it has already roared
      action: { kind: "chase", steps: 0 },
    },
  ]);
}

function only(horde: Horde): Enemy {
  const [enemy] = horde.enemies;

  if (enemy === undefined) {
    throw new Error("The horde is empty.");
  }

  return enemy;
}

function run(horde: Horde, seconds: number, preys: readonly GroundPoint[]): Enemy {
  for (let step = 0; step < stepsIn(seconds); step += 1) {
    horde.step(preys);
  }

  return only(horde);
}

test("a boss goes after somebody up to the line of its circle, and gives up right after it", () => {
  const inside = away("stoneCashew", 0);
  const outside = away("stoneCashew", 0);

  run(inside, 0.1, [pointAhead(FIELD, 0, LEASH_METERS - 0.1)]);
  run(outside, 0.1, [pointAhead(FIELD, 0, LEASH_METERS + 0.1)]);

  expect(watchOf(only(inside))).toBe("fighting");
  expect(only(outside).action.kind).toBe("calm");
});

test("a common enemy forgets who is far from it, even inside that circle", () => {
  const prey = pointAhead(FIELD, 0, LEASH_METERS - 1);

  expect(run(away("cashew", 0), 0.1, [prey]).action.kind).toBe("calm");
});

test("a boss that gave up retreats and heals until it is at its place again", () => {
  const horde = away("stoneCashew", 8);
  const start = run(horde, 0.5, []);

  expect(watchOf(start)).toBe("retreating");
  expect(start.health).toBeGreaterThan(40);

  const end = run(horde, 10, []);

  expect(metersBetween(end, FIELD)).toBeLessThan(2);
  expect(end.health).toBe(fullHealthOf(end));
  expect(watchOf(end)).toBeNull();
});

test("a boss at its place still tells that it is healing", () => {
  const horde = away("stoneCashew", 0);

  expect(watchOf(run(horde, 0.5, []))).toBe("retreating");
  expect(watchOf(run(horde, 10, []))).toBeNull();
});

test("only a boss has a circle", () => {
  expect(watchOf(only(away("cashew", 5)))).toBeNull();
});
