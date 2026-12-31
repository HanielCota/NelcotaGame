import { describe, expect, test } from "bun:test";

import { hurtEnemy } from "../../enemies/blows";
import { type Enemy, type EnemyAction, hangEnemy, speedOf } from "../../enemies/enemy";
import { Horde } from "../../enemies/horde";
import { type EnemyKind } from "../../enemies/traits";
import { Fight } from "../../fight";
import { turnBetween } from "../../geometry/blend";
import { type GroundPoint, headingTo, pointAhead } from "../../geometry/shapes";
import { PLACES } from "../../map/places";
import { DUMMY_SPOTS } from "../../map/training-yard";
import type { MatchEvent } from "../../match-event";
import { type Command, STANDING, type Want } from "../../players/command";
import { placePlayer, type Player } from "../../players/player";
import { stepsIn } from "../../time";
import { type AimedSkill, reachOfSkill } from "../aiming/skill-reach";
import { SKY_SWORD } from "../skills";
import { ARROWS } from "./arrow-kinds";
import { ICE_RAIN } from "./arrow-rain";
import { RAIN_SHOT, SHOTS, SUN_SHOT, WALKING_SHOT } from "./bow-skills";
import { FROST_LEAP, ICE_VOLLEY, SHATTER } from "./ice-skills";

const HERE: GroundPoint = PLACES.stoneCircle;
const [STRAW] = DUMMY_SPOTS;

/** Nobody can stand here, and only a leap passes over it. */
const OVER_WATER: GroundPoint = { x: -31, z: 6 };

type EventOf<Kind extends MatchEvent["kind"]> = Extract<MatchEvent, { kind: Kind }>;

/** The archer in the open field, with one enemy on its feet to the south. */
function meet(kind: EnemyKind, meters: number, more: Partial<Enemy> = {}, power = 0): Fight {
  const home = pointAhead(HERE, 0, meters);
  const fruit = hangEnemy({
    id: "enemy-0",
    kind,
    phase: 1,
    home,
    perch: { ...home, height: 2 },
    heading: 0,
  });
  const enemy: Enemy = { ...fruit, height: 0, action: { kind: "chase", steps: 0 }, ...more };
  const fight = new Fight(1, new Horde([enemy]));

  fight.place("ana", { ...placePlayer(HERE, { hero: "iceArcher" }), power });

  return fight;
}

function enemyOf(fight: Fight): Enemy {
  const [enemy] = fight.enemies;

  if (enemy === undefined) {
    throw new Error("The fight has no enemy.");
  }

  return enemy;
}

function archerOf(fight: Fight): Player {
  const player = fight.players.get("ana");

  if (player === undefined) {
    throw new Error("The archer left the fight.");
  }

  return player;
}

function run(fight: Fight, seconds: number): MatchEvent[] {
  return Array.from({ length: stepsIn(seconds) }, () => fight.step()).flat();
}

function press(
  fight: Fight,
  want: Want,
  seconds: number,
  more: Partial<Command> = {},
): MatchEvent[] {
  fight.wish("ana", { ...STANDING, ...more, wants: [want] });

  return run(fight, seconds);
}

function hitsOf(events: readonly MatchEvent[]): EventOf<"hit">[] {
  return events.filter((event) => event.kind === "hit");
}

/** From the gesture to when everything on the place is inside the ice. */
const RAIN_LANDS = RAIN_SHOT.releasesAt + ICE_RAIN.fallsAt + 0.05;

const ICE: EnemyAction = { kind: "frozen", steps: 0, seconds: 2 };

describe("the arrows of ice", () => {
  test("make who they hit slow, and the cold passes", () => {
    const fight = meet("cashew", 7);

    expect(hitsOf(press(fight, "swing", 0.5))[0]?.strike).toBe("iceArrow");
    expect(enemyOf(fight).chillSteps).toBeGreaterThan(0);

    run(fight, 2.1);

    expect(enemyOf(fight).chillSteps).toBe(0);
  });

  test("a cold enemy walks half of the way that another one does", () => {
    const walked = (chillSteps: number): number => {
      const fight = meet("cashew", 8, { chillSteps });
      const before = enemyOf(fight);

      run(fight, 0.5);

      const after = enemyOf(fight);

      return Math.hypot(after.x - before.x, after.z - before.z);
    };

    expect(walked(stepsIn(2)) / walked(0)).toBeCloseTo(0.5, 1);
  });

  test("make who they hit slow when she walks too", () => {
    const fight = meet("stoneCashew", 4);
    const [hit] = hitsOf(press(fight, "swing", 0.4, { walk: { x: 1, z: 0 } }));

    expect(hit?.strike).toBe("iceArrow");
    expect(hit?.damage).toBe(Math.round(ARROWS.iceArrow.damage * WALKING_SHOT.damageShare));
    expect(enemyOf(fight).chillSteps).toBeGreaterThan(0);
    expect(archerOf(fight).x).toBeGreaterThan(HERE.x + 0.5);
  });

  test("the third one of the combo is the strongest", () => {
    const fight = meet("stoneCashew", 6);
    const seconds = SHOTS.reduce((sum, shot) => sum + shot.seconds, 0) + 0.1;
    const events = Array.from({ length: stepsIn(seconds) }, () => press(fight, "swing", 1 / 60));

    expect(hitsOf(events.flat()).map(({ strike }) => strike)).toEqual([
      "iceArrow",
      "iceArrow",
      "strongIceArrow",
    ]);
  });
});

describe("the volley", () => {
  test("shoots every arrow, one after the other, and asks for a wait", () => {
    const fight = meet("stoneCashew", 4);
    const hits = hitsOf(press(fight, "dash", ICE_VOLLEY.seconds + 0.3));

    expect(hits).toHaveLength(ICE_VOLLEY.arrows);
    expect(hits.every(({ damage }) => damage === ARROWS.volleyArrow.damage)).toBe(true);
    expect(archerOf(fight).waits.dash).toBeGreaterThan(0);
    expect(fight.called.arrows).toEqual([]);
  });

  test("follows the pointer while the arrows leave", () => {
    const fight = new Fight(1, new Horde([]));

    fight.place("ana", placePlayer(HERE, { hero: "iceArcher" }));
    press(fight, "dash", 0.3, { target: pointAhead(HERE, 0, 6) });

    expect(archerOf(fight).heading).toBeCloseTo(0);

    fight.wish("ana", { ...STANDING, target: pointAhead(HERE, 1, 6) });
    run(fight, 0.6);

    expect(archerOf(fight).heading).toBeCloseTo(1, 1);
    expect(archerOf(fight).action.kind).toBe("iceVolley");
  });

  test("a roll ends it, and the arrows that did not leave are lost", () => {
    const fight = meet("stoneCashew", 4);
    const before = press(fight, "dash", ICE_VOLLEY.cutAt + 0.05);
    const after = press(fight, "dodge", 1);
    const hits = hitsOf([...before, ...after]);

    expect(hits.length).toBeGreaterThan(0);
    expect(hits.length).toBeLessThan(ICE_VOLLEY.arrows / 2);
  });
});

describe("the rain of ice", () => {
  test("freezes who is under it, who then does nothing until the ice ends", () => {
    const fight = meet("cashew", 5);
    const { x, z } = enemyOf(fight);

    expect(
      hitsOf(press(fight, "whirlwind", RAIN_LANDS, { target: { x, z } })).map(
        ({ strike }) => strike,
      ),
    ).toEqual(["iceRain"]);

    const frozen = enemyOf(fight);

    expect(frozen.action.kind).toBe("frozen");

    const events = run(fight, 2);

    expect(enemyOf(fight)).toMatchObject({ x: frozen.x, z: frozen.z, action: { kind: "frozen" } });
    expect(events.filter(({ kind }) => ["blast", "hurt"].includes(kind))).toEqual([]);

    run(fight, 0.6);

    expect(enemyOf(fight).action.kind).not.toBe("frozen");
    expect(enemyOf(fight).chillSteps).toBeGreaterThan(0);
  });

  test("makes a boss slow, and does not hold it", () => {
    const fight = meet("stoneCashew", 4);
    const hits = hitsOf(press(fight, "whirlwind", RAIN_LANDS, { target: enemyOf(fight) }));

    expect(hits.map(({ strike }) => strike)).toEqual(["iceRain"]);
    expect(enemyOf(fight).action.kind).not.toBe("frozen");
    expect(enemyOf(fight).chillSteps).toBeGreaterThan(0);
  });

  test("does not reach who is outside of it", () => {
    const fight = meet("cashew", 5);
    const target = pointAhead(HERE, Math.PI, 5);

    expect(hitsOf(press(fight, "whirlwind", RAIN_LANDS, { target }))).toEqual([]);
    expect(enemyOf(fight).action.kind).not.toBe("frozen");
  });
});

describe("the ice around an enemy", () => {
  test("is not broken by a common blow, and lets nobody be pushed", () => {
    const fight = meet("cashew", 5, { action: ICE });
    const { x, z } = enemyOf(fight);

    expect(hitsOf(press(fight, "swing", 0.6))).toHaveLength(1);
    expect(enemyOf(fight)).toMatchObject({ x, z, action: { kind: "frozen" } });
  });

  test("brings down who was in the air", () => {
    const fight = meet("goldCashew", 6, {
      height: 3,
      action: { kind: "frozen", steps: 0, seconds: 0.1 },
    });

    run(fight, 0.3);

    expect(enemyOf(fight).height).toBeGreaterThan(0);
    expect(enemyOf(fight).action.kind).toBe("frozen");

    run(fight, 0.6);

    expect(enemyOf(fight).height).toBe(0);
    expect(enemyOf(fight).action.kind).not.toBe("frozen");
  });

  test("ends with the enemy when its health is over", () => {
    const fight = meet("cashew", 5, { action: ICE, health: 1 });

    expect(press(fight, "swing", 0.6).some(({ kind }) => kind === "defeated")).toBe(true);
  });

  test("breaks with the arrow of the winter, which hurts more", () => {
    const damageTo = (more: Partial<Enemy>): number | undefined => {
      const fight = meet("cashew", 5, { health: 500, ...more }, SKY_SWORD.damageToFill);

      return hitsOf(press(fight, "skySword", SUN_SHOT.seconds + 0.3))[0]?.damage;
    };

    expect(damageTo({})).toBe(ARROWS.winterArrow.damage);
    expect(damageTo({ action: ICE })).toBe(Math.round(ARROWS.winterArrow.damage * SHATTER));
  });
});

test("the leap freezes who came close, and goes away from them", () => {
  const fight = meet("cashew", 1.6);
  const enemy = enemyOf(fight);
  const events = press(fight, "parry", FROST_LEAP.seconds);
  const archer = archerOf(fight);

  expect(hitsOf(events).map(({ strike }) => strike)).toEqual(["frostNova"]);
  expect(enemyOf(fight).action.kind).toBe("frozen");
  expect(Math.hypot(archer.x - HERE.x, archer.z - HERE.z)).toBeCloseTo(FROST_LEAP.meters, 1);
  expect(Math.abs(turnBetween(headingTo(HERE, archer), headingTo(enemy, HERE)))).toBeLessThan(0.01);
  expect(archer.waits.parry).toBeGreaterThan(0);
});

test.each(["iceRain", "frostNova"] as const)(
  "%s leaves a boss slow and going on with the attack that it was preparing",
  (strike) => {
    const windup: EnemyAction = {
      kind: "windup",
      steps: 5,
      attack: "quake",
      from: HERE,
      target: HERE,
      left: 0,
    };
    const boss = enemyOf(meet("stoneCashew", 4, { action: windup }));
    const after = hurtEnemy(boss, { who: "ana", strike, damage: 1, from: HERE });

    expect(after.action).toEqual(windup);
    expect(speedOf(after)).toBeLessThan(speedOf(boss));
  },
);

test.each([
  ["the ice holds who leaps over the field", "iceRain", HERE, "frozen"],
  ["the ice does not hold who leaps over the water", "iceRain", OVER_WATER, "attack"],
  ["the sword of the sky throws up who leaps over the field", "skySword", HERE, "lifted"],
  ["the sword of the sky leaves who leaps over the water", "skySword", OVER_WATER, "attack"],
] as const)("%s", (_, strike, place, kind) => {
  const leaping: Enemy = {
    ...enemyOf(meet("cashew", 0)),
    ...place,
    action: { kind: "attack", steps: 1, attack: "pounce", from: place, target: HERE, left: 0 },
  };

  expect(hurtEnemy(leaping, { who: "ana", strike, damage: 1, from: place }).action.kind).toBe(kind);
});

test.each<[AimedSkill, number]>([
  ["dash", 0],
  ["whirlwind", 0],
  ["skySword", SKY_SWORD.damageToFill],
])("what the page shows before the skill %s is who it hits", (skill, power) => {
  const fight = new Fight();

  fight.place("ana", {
    ...placePlayer(pointAhead(STRAW, Math.PI, 6), { hero: "iceArcher" }),
    power,
  });

  const command = { ...STANDING, target: { x: STRAW.x, z: STRAW.z } };
  const { foes, isReady } = reachOfSkill(archerOf(fight), skill, command, fight.dummies);
  const hit = new Set(hitsOf(press(fight, skill, 3, command)).map(({ foe }) => foe));

  expect(isReady).toBe(true);
  expect(hit.size).toBeGreaterThan(0);
  expect([...hit].filter((foe) => !foes.includes(foe))).toEqual([]);
});
