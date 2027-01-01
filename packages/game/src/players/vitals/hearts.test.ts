import { describe, expect, test } from "bun:test";

import { BLESSING_NUMBERS, NO_GIFTS } from "../../blessings/blessings";
import { hangLastBoss } from "../../enemies/bosses";
import { type Enemy, fullHealthOf, hangEnemy } from "../../enemies/enemy";
import { Horde } from "../../enemies/horde";
import { Fight } from "../../fight";
import { metersBetween, pointAhead } from "../../geometry/shapes";
import type { MatchEvent } from "../../match-event";
import { stepsIn } from "../../time";
import { STANDING } from "../command";
import { FULL_HEALTH, placePlayer, type Player } from "../player";
import { FallenHearts } from "./fallen-hearts";
import { canTakeHeart, healPlayer, HEART, type Heart, stepHeart } from "./hearts";

const HERE = { x: 0, z: -38 };
const READY: Heart = { id: "heart-1", ...HERE, steps: stepsIn(HEART.hopSeconds) };

function wounded(aside = 0): Player {
  return { ...placePlayer({ x: HERE.x + aside, z: HERE.z }), health: 40 };
}

describe("a heart", () => {
  test("is taken by who is wounded and inside its reach", () => {
    expect(canTakeHeart(READY, wounded(HEART.reach))).toBe(true);
    expect(canTakeHeart(READY, wounded(HEART.reach + 0.01))).toBe(false);
  });

  test("waits for who needs it", () => {
    expect(canTakeHeart(READY, placePlayer(HERE))).toBe(false);
    expect(
      canTakeHeart(READY, { ...wounded(), health: 0, action: { kind: "fallen", steps: 0 } }),
    ).toBe(false);
  });

  test("is not taken while it hops out of the enemy", () => {
    expect(canTakeHeart({ ...READY, steps: READY.steps - 1 }, wounded())).toBe(false);
  });

  test("never heals more than the full health", () => {
    expect(healPlayer(wounded(), HEART.heals).health).toBe(40 + HEART.heals);
    expect(healPlayer({ ...wounded(), health: FULL_HEALTH - 1 }, HEART.heals).health).toBe(
      FULL_HEALTH,
    );
  });

  test("is gone after a while", () => {
    const last = stepsIn(HEART.seconds) - 1;

    expect(stepHeart({ ...READY, steps: last - 1 })?.steps).toBe(last);
    expect(stepHeart({ ...READY, steps: last })).toBeNull();
  });
});

/** Somebody beside an enemy that falls with one blow. */
function meetWeakEnemy(seed: number): Fight {
  const home = pointAhead(HERE, 0, 1.5);
  const perch = { ...home, height: 2 };
  const fruit = hangEnemy({ id: "enemy", kind: "cashew", phase: 1, home, perch, heading: 0 });
  const horde = new Horde([
    { ...fruit, height: 0, health: 1, action: { kind: "chase", steps: 0 } },
  ]);
  const fight = new Fight(1, horde, seed);

  fight.place("ana", { ...placePlayer(HERE), heading: 0 });

  return fight;
}

function run(fight: Fight, seconds: number): MatchEvent[] {
  return Array.from({ length: stepsIn(seconds) }, () => fight.step()).flat();
}

test("only a few of the defeated enemies leave a heart, there where they were", () => {
  const MATCHES = 400;
  const drops = Array.from({ length: MATCHES }, (_, seed) => {
    const fight = meetWeakEnemy(seed);

    fight.wish("ana", { ...STANDING, wants: ["swing"] });

    const defeat = run(fight, 0.3).find(({ kind }) => kind === "defeated");

    return { defeat, hearts: fight.hearts.now };
  });
  const lucky = drops.filter(({ hearts }) => hearts.length > 0);
  const [first] = lucky;

  expect(drops.every(({ defeat }) => defeat !== undefined)).toBe(true);
  expect(lucky.length / MATCHES).toBeGreaterThan(HEART.chance / 2);
  expect(lucky.length / MATCHES).toBeLessThan(HEART.chance * 1.5);
  expect(first?.defeat).toMatchObject({ x: first?.hearts[0]?.x, z: first?.hearts[0]?.z });
});

test("the wounded one takes the heart, once, and the whole one beside them does not", () => {
  const fight = new Fight(1, new Horde([]));

  fight.place("ana", placePlayer(HERE));
  fight.place("bia", { ...wounded(), breathlessSteps: stepsIn(9) });
  fight.hearts.now = [{ ...READY, steps: 0 }];

  expect(run(fight, HEART.hopSeconds + 0.5)).toEqual([
    { kind: "healed", who: "bia", health: HEART.heals, ...HERE },
  ]);
  expect(fight.players.get("bia")?.health).toBe(40 + HEART.heals);
  expect(fight.hearts.now).toEqual([]);
});

describe("the roar of a boss with half of its health", () => {
  function meetTiredBoss(boss: Enemy, people: readonly string[]): { fight: Fight; boss: Enemy } {
    const tired: Enemy = {
      ...boss,
      ...HERE,
      home: HERE,
      height: 0,
      health: fullHealthOf(boss) * 0.4,
      action: { kind: "chase", steps: 0 },
    };
    const fight = new Fight(1, new Horde([tired]));

    for (const id of people) {
      fight.place(id, placePlayer(pointAhead(HERE, 0, 6)));
    }

    return { fight, boss: tired };
  }

  function roarsIn(fight: Fight): number {
    return run(fight, 0.5).filter(({ kind }) => kind === "enraged").length;
  }

  test("leaves one heart to who plays alone, beside the boss and not under it", () => {
    const { fight, boss } = meetTiredBoss(hangLastBoss(1), ["ana"]);

    expect(roarsIn(fight)).toBe(1);
    expect(fight.hearts.now).toHaveLength(1);

    expect(fight.hearts.now.every((heart) => metersBetween(heart, boss) > boss.radius)).toBe(true);
  });

  test("leaves none to a group", () => {
    const { fight } = meetTiredBoss(hangLastBoss(1), ["ana", "bia"]);

    expect(roarsIn(fight)).toBe(1);
    expect(fight.hearts.now).toEqual([]);
  });
});

test("the coffee makes a heart heal more for who takes it", () => {
  const fight = new Fight(1, new Horde([]));
  const gifts = { ...NO_GIFTS, taken: ["coffee", "coffee"] } as const;

  fight.place("bia", { ...wounded(), gifts, breathlessSteps: stepsIn(9) });
  fight.hearts.now = [READY];

  expect(run(fight, 0.1)).toEqual([
    {
      kind: "healed",
      who: "bia",
      health: HEART.heals + 2 * BLESSING_NUMBERS.coffee.health,
      ...HERE,
    },
  ]);
});

test("the harvest brings more hearts, only to who has it", () => {
  const chance = HEART.chance + BLESSING_NUMBERS.harvest.percent / 100 / 2;
  const harvester = placePlayer(HERE, { gifts: { ...NO_GIFTS, taken: ["harvest"] } });
  const heartsOf = (winner: Player): number => {
    const hearts = new FallenHearts(
      () => chance,
      () => "heart-1",
    );

    hearts.drop(HERE, winner);

    return hearts.now.length;
  };

  expect([heartsOf(harvester), heartsOf(placePlayer(HERE))]).toEqual([1, 0]);
});
