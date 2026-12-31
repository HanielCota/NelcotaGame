import { expect, test } from "bun:test";

import { type GroundPoint, pointAhead } from "../../geometry/shapes";
import { HEART } from "../../map/lands/heart/heart";
import { stepsIn } from "../../time";
import type { AttackKind } from "../attacks/attacks";
import { WILD_PARTS } from "../attacks/bosses/wild-attacks";
import { hangLastBoss } from "../bosses";
import { type BossPart, type Enemy, ENEMY_LIFE, fullHealthOf } from "../enemy";
import { Horde } from "../horde";
import { ENEMIES } from "../traits";

const PREY = pointAhead(HEART.middle, 0.4, 5);
const ID = "king-0";

function awake(more: Partial<Enemy> = {}): Horde {
  return new Horde([{ ...hangLastBoss(6), action: { kind: "chase", steps: 0 }, ...more }]);
}

function only({ enemies: [enemy] }: Horde): Enemy {
  if (enemy === undefined) {
    throw new Error("The horde is empty.");
  }

  return enemy;
}

/** The attacks of a long fight, in order. */
function watch(horde: Horde, seconds: number, prey: GroundPoint = PREY): AttackKind[] {
  return Array.from({ length: stepsIn(seconds) }, () => {
    const { attacksDone } = only(horde);

    horde.step([prey]);

    const { action, attacksDone: now } = only(horde);

    return action.kind === "windup" && now > attacksDone ? [action.attack] : [];
  }).flat();
}

test.each([
  [1, 1],
  [2, 0.6],
  [3, 0.3],
] as const)("in the part %i he uses only its attacks, and all of them", (part, share) => {
  const horde = awake({ part, health: fullHealthOf(hangLastBoss(6)) * share });
  const seen = watch(horde, 60);

  expect(new Set<AttackKind>(seen)).toEqual(new Set(WILD_PARTS[part]));
  expect(seen.filter((attack, index) => attack === seen[index - 1])).toEqual([]);
});

test("he roars once at each part, and only the last one makes him angry", () => {
  const full = fullHealthOf(hangLastBoss(6));
  const horde = awake();
  const blow = { who: "ana", strike: "swing", from: PREY } as const;
  const parts: { part: BossPart; isAngry: boolean; roars: number }[] = [];

  for (const damage of [1, full / 3, full / 3]) {
    horde.hurt(ID, { ...blow, damage });

    const roars = Array.from({ length: stepsIn(8) }, () => horde.step([PREY]))
      .flat()
      .filter(({ kind }) => kind === "enraged").length;
    const { part, isAngry } = only(horde);

    parts.push({ part, isAngry, roars });
  }

  expect(parts).toEqual([
    { part: 1, isAngry: false, roars: 0 },
    { part: 2, isAngry: false, roars: 1 },
    { part: 3, isAngry: true, roars: 1 },
  ]);
});

test("a blow that skips a part goes straight to the last one", () => {
  const horde = awake();
  const damage = fullHealthOf(only(horde)) * 0.9;

  horde.hurt(ID, { who: "ana", strike: "swing", from: PREY, damage });
  horde.step([PREY]);

  expect(only(horde)).toMatchObject({ part: 3, action: { kind: "roar" } });
});

test("nobody hurts him before he is awake", () => {
  const horde = new Horde([hangLastBoss(6)]);

  expect(only(horde).action.kind).toBe("rising");
  horde.hurt(ID, { who: "ana", strike: "swing", from: PREY, damage: 500 });
  expect(only(horde).health).toBe(fullHealthOf(only(horde)));

  Array.from({ length: stepsIn(ENEMY_LIFE.rising) + 1 }, () => horde.step([PREY]));
  expect(only(horde).action.kind).not.toBe("rising");
});

test("only he fights in parts", () => {
  const rooted = Object.values(ENEMIES).filter(({ isRooted }) => isRooted);

  expect(rooted).toEqual([ENEMIES.cajuBravo]);
});
