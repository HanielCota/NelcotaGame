import { expect, test } from "bun:test";

import { type AttackKind, ATTACKS, type EnemyAction } from "@nelcota/game";

import type { ShownEnemy } from "../stance";
import { createAttackEchoes } from "./attack-echoes";
import { blowsOfEcho } from "./coming-blows";

const HERE = { x: 0, z: 0 };
const FRAME = 1 / 60;

function doing(action: EnemyAction, actionSeconds: number): ShownEnemy {
  return {
    id: "enemy",
    kind: "kingCashew",
    phase: 1,
    party: 1,
    part: 1,
    ...HERE,
    radius: 1,
    height: 0,
    heading: 0,
    health: 10,
    push: HERE,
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
    perch: { ...HERE, height: 0 },
    home: HERE,
    action,
    actionSeconds,
  };
}

function attacking(attack: AttackKind, seconds: number): ShownEnemy {
  const aim = { from: HERE, target: { x: 0, z: 5 } };

  return doing({ kind: "attack", steps: 0, attack, left: 0, ...aim }, seconds);
}

/** The marks that are left on the ground for each picture after an attack that ended like this. */
function marksAfter(last: ShownEnemy, next: ShownEnemy, pictures: number): number[] {
  const echoes = createAttackEchoes();

  echoes.listen([last], FRAME);

  return Array.from(
    { length: pictures },
    () => echoes.listen([next], FRAME).flatMap(blowsOfEcho).length,
  );
}

const RESTING = doing({ kind: "rest", steps: 0 }, 0);

test("the last blow keeps shining after the attack is over, and then goes away", () => {
  const marks = marksAfter(attacking("pounce", ATTACKS.pounce.seconds), RESTING, 30);

  expect(marks.slice(0, 10)).toEqual(Array.from({ length: 10 }, () => 1));
  expect(marks.at(-1)).toBe(0);
});

test("an attack that the ice stopped does not land the blows that were left", () => {
  const frozen = doing({ kind: "frozen", steps: 0, seconds: 1 }, 0);

  expect(marksAfter(attacking("royalLeap", 0.4), frozen, 5)).toEqual([0, 0, 0, 0, 0]);
  expect(marksAfter(attacking("royalLeap", 0.65), frozen, 5)).toEqual([1, 1, 1, 1, 1]);
});

test("who dies in the middle of a charge leaves no way behind", () => {
  const dying = doing({ kind: "dying", steps: 0 }, 0);

  expect(marksAfter(attacking("royalRush", 0.3), dying, 3)).toEqual([0, 0, 0]);
});

test("nobody that is gone from the picture leaves a mark", () => {
  const echoes = createAttackEchoes();

  echoes.listen([attacking("pounce", ATTACKS.pounce.seconds)], FRAME);

  expect(echoes.listen([], FRAME)).toEqual([]);
});
