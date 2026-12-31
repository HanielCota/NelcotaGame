import { describe, expect, test } from "bun:test";

import { Fight } from "../fight";
import { createMatch } from "../match";
import { type Phase, PHASE_REST_SECONDS } from "../phase";
import { NO_KIT } from "../players/player";
import { stepsIn } from "../time";
import { BOSSES, hangLastBoss } from "./bosses";
import {
  damageOf,
  type Enemy,
  faceParty,
  fullHealthOf,
  type PartySize,
  partySizeOf,
} from "./enemy";
import { type EnemyKind } from "./traits";

const PEOPLE = ["ana", "bia", "caio", "davi"] as const;

function healthsAgainst(kind: EnemyKind, phase: Phase = 1): number[] {
  return ([1, 2, 3, 4] as const).map((party) => fullHealthOf({ kind, phase, party }));
}

function bossOf(enemies: readonly Enemy[]): Enemy | undefined {
  return enemies.find(({ kind }) => kind === "stoneCashew");
}

describe("the numbers of an enemy", () => {
  test("grow with each person, and much more in a boss than in a cashew", () => {
    expect(healthsAgainst("stoneCashew")).toEqual([560, 896, 1232, 1568]);
    expect(healthsAgainst("cashew")).toEqual([85, 106, 128, 149]);
  });

  test("grow with the phase and the group together", () => {
    expect(fullHealthOf({ kind: "kingCashew", phase: 3, party: 4 })).toBe(5635);
    expect(damageOf({ kind: "kingCashew", phase: 3, party: 1 })).toBe(56);
    expect(damageOf({ kind: "kingCashew", phase: 3, party: 4 })).toBe(64);
  });

  test.each([
    [0, 1],
    [1, 1],
    [2, 2],
    [4, 4],
    [5, 4],
  ] as const)("with %d people in the match, count as a group of %d", (people, party) => {
    expect(partySizeOf(people)).toBe(party);
  });
});

test("an enemy keeps the share of its health when the group changes", () => {
  const king = hangLastBoss(1);
  const hurt = { ...king, health: fullHealthOf(king) / 2 };
  const [stronger, back] = [faceParty(hurt, 3), faceParty(faceParty(hurt, 3), 1)];

  expect(stronger.health).toBe(fullHealthOf(stronger) / 2);
  expect(back.health).toBeCloseTo(hurt.health);
  expect(faceParty({ ...king, health: 0 }, 4).health).toBe(0);
});

describe("in a match", () => {
  test("the enemies follow who enters and who leaves", () => {
    const match = createMatch();
    const read = () => {
      match.step();

      return bossOf(match.readSurroundings().enemies)?.health;
    };

    const healths = PEOPLE.map((id) => {
      match.join(id, "ranch", "swordswoman");

      return read();
    });

    expect(healths).toEqual(healthsAgainst("stoneCashew"));

    match.leave("davi");
    match.leave("caio");
    expect(read()).toBe(896);
  });

  test("the next phase starts with the strength of the group", () => {
    const fight = new Fight();

    for (const id of PEOPLE.slice(0, 2)) {
      fight.enter(id, "ranch", { hero: "swordswoman", ...NO_KIT });
    }

    fight.progress.defeatedBosses = BOSSES;

    for (let step = 0; step < stepsIn(PHASE_REST_SECONDS) + 1; step += 1) {
      fight.step();
    }

    const party: PartySize = 2;

    expect(bossOf(fight.enemies)).toMatchObject({
      party,
      health: fullHealthOf({ kind: "stoneCashew", phase: 2, party }),
    });
  });
});
