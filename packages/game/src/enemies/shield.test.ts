import { expect, test } from "bun:test";

import type { StrikeKind } from "../combat/strikes";
import { type GroundPoint, pointAhead } from "../geometry/shapes";
import { PLACES } from "../map/places";
import type { Blow } from "./blows";
import { hurtEnemy } from "./blows";
import { type Enemy, type EnemyAction, hangEnemy } from "./enemy";
import { isBlocked } from "./shield";

const FIELD: GroundPoint = PLACES.stoneCircle;
const FRONT = pointAhead(FIELD, 0, 2);
const BACK = pointAhead(FIELD, Math.PI, 2);

function doing(kind: "chase" | "rest" | "hurt", who: Enemy["kind"] = "shieldCashew"): Enemy {
  const action: EnemyAction = { kind, steps: 0 };

  return {
    ...hangEnemy({
      id: "enemy-0-0",
      kind: who,
      phase: 1,
      perch: { ...FIELD, height: 0 },
      home: FIELD,
      heading: 0,
    }),
    action,
  };
}

function blow(strike: StrikeKind, from: GroundPoint): Blow {
  return { who: "ana", strike, damage: 10, from };
}

test("the shield stops a common blow from the front, and it goes on walking", () => {
  const enemy = doing("chase");

  expect(isBlocked(enemy, blow("swing", FRONT))).toBeTrue();
  expect(hurtEnemy(enemy, blow("swing", FRONT))).toEqual({ ...enemy, health: enemy.health - 10 });
});

test.each([
  ["a common blow from behind", doing("chase"), blow("swing", BACK)],
  ["a strong blow from the front", doing("chase"), blow("spin", FRONT)],
  ["a fire, which burns everything", doing("chase"), blow("ember", FRONT)],
  ["a wound that was already open", doing("chase"), blow("bleeding", FRONT)],
  ["any blow while the arm rests", doing("rest"), blow("swing", FRONT)],
  ["any blow on who has no shield", doing("chase", "cashew"), blow("swing", FRONT)],
])("%s goes through", (_, enemy, given) => {
  expect(isBlocked(enemy, given)).toBeFalse();
});
