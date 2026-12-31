import { describe, expect, test } from "bun:test";

import { type Enemy, hangEnemy } from "../../enemies/enemy";
import { Horde } from "../../enemies/horde";
import { ENEMIES, type EnemyKind } from "../../enemies/traits";
import { Fight } from "../../fight";
import { type GroundPoint, metersBetween, pointAhead } from "../../geometry/shapes";
import { PLACES } from "../../map/places";
import type { MatchEvent } from "../../match-event";
import { type Command, STANDING, type Want } from "../../players/command";
import { FULL_HEALTH, placePlayer, type Player } from "../../players/player";
import { stepsIn } from "../../time";
import { reachOfSkill } from "../aiming/skill-reach";
import type { StrikeKind } from "../strikes";
import { BAT_NIGHT, BAT_POUNCE, CLEAVES, NIGHTFALL } from "./axe-skills";
import { BAT_FLOCK } from "./bat-flock";
import { THROWN_AXE } from "./thrown-axe";

const HERE: GroundPoint = PLACES.stoneCircle;

/** Nothing but her night gives her health back. */
const BREATHLESS = { breathlessSteps: stepsIn(60) } as const;

const IN_NIGHT = {
  ...BREATHLESS,
  night: { steps: stepsIn(60), heals: BAT_NIGHT.healsAtMost },
} as const;

type EventOf<Kind extends MatchEvent["kind"]> = Extract<MatchEvent, { kind: Kind }>;

function stand(id: string, kind: EnemyKind, meters: number, more: Partial<Enemy> = {}): Enemy {
  const home = pointAhead(HERE, 0, meters);
  const fruit = hangEnemy({
    id,
    kind,
    phase: 1,
    home,
    perch: { ...home, height: 2 },
    heading: 0,
  });

  // Inside the ice nobody walks or strikes, so only her blows change the fight.
  return { ...fruit, height: 0, action: { kind: "frozen", steps: 0, seconds: 60 }, ...more };
}

/** Margot in the open field, looking at who is to the south. */
function meet(enemies: readonly Enemy[], more: Partial<Player> = {}): Fight {
  const fight = new Fight(1, new Horde(enemies));

  fight.place("ana", { ...placePlayer(HERE, { hero: "vampireMaid" }), ...more });

  return fight;
}

function enemyOf(fight: Fight, id = "enemy-0"): Enemy {
  const enemy = fight.enemies.find((one) => one.id === id);

  if (enemy === undefined) {
    throw new Error(`The fight has no "${id}".`);
  }

  return enemy;
}

function playerOf(fight: Fight, id = "ana"): Player {
  const player = fight.players.get(id);

  if (player === undefined) {
    throw new Error(`"${id}" left the fight.`);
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
  { who = "ana", ...more }: Partial<Command> & { who?: string } = {},
): MatchEvent[] {
  fight.wish(who, { ...STANDING, ...more, wants: [want] });

  return run(fight, seconds);
}

function hitsOf(events: readonly MatchEvent[], strike?: StrikeKind): EventOf<"hit">[] {
  return events
    .filter((event) => event.kind === "hit")
    .filter((hit) => strike === undefined || hit.strike === strike);
}

function damagesOf(events: readonly MatchEvent[], strike?: StrikeKind): number[] {
  return hitsOf(events, strike).map(({ damage }) => damage);
}

/** The three cuts of a combo, one right after the other. */
function combo(fight: Fight): MatchEvent[] {
  return CLEAVES.flatMap(({ seconds }) => press(fight, "swing", seconds + 0.02));
}

describe("the common attack", () => {
  test("cuts for 16, 17 and 33", () => {
    const events = combo(meet([stand("enemy-0", "stoneCashew", 3)]));

    expect(damagesOf(events, "cleave")).toEqual([16, 17]);
    expect(damagesOf(events, "reap")).toEqual([33]);
  });

  test("opens a wound with every cut, and the third one gives 33 to who already bleeds", () => {
    const fight = meet([stand("enemy-0", "stoneCashew", 3)]);

    for (const { seconds } of CLEAVES) {
      fight.enemies.forEach((enemy) => Object.assign(enemy, { bleedSteps: 0, woundedBy: null }));
      press(fight, "swing", seconds + 0.02);

      expect(enemyOf(fight)).toMatchObject({ woundedBy: "ana" });
      expect(enemyOf(fight).bleedSteps).toBeGreaterThan(0);
    }

    const bleeding = { bleedSteps: stepsIn(4), woundedBy: "ana" };
    const events = combo(meet([stand("enemy-0", "stoneCashew", 3, bleeding)]));

    expect(damagesOf(events, "reap")).toEqual([33]);
  });

  test("reaches everybody in front of her, and nobody behind", () => {
    const front = stand("enemy-0", "cashew", 2);
    const behind = stand("enemy-1", "cashew", -2);

    expect(hitsOf(press(meet([front, behind]), "swing", 0.4)).map(({ foe }) => foe)).toEqual([
      "enemy-0",
    ]);
  });
});

describe("the thrown axe", () => {
  test("cuts once on the way out and once on the way back, and opens a wound", () => {
    const fight = meet([stand("enemy-0", "stoneCashew", 5)]);
    const events = press(fight, "whirlwind", 1.3);

    expect(damagesOf(events, "thrownAxe")).toEqual([THROWN_AXE.damage, THROWN_AXE.damage]);
    expect(enemyOf(fight).bleedSteps).toBeGreaterThan(0);
    expect(fight.called.thrownAxes).toEqual([]);
  });

  test("goes back to where she is now", () => {
    const fight = meet([]);

    press(fight, "whirlwind", 0.75);

    const walked = pointAhead(HERE, Math.PI / 2, 4);

    fight.players.set("ana", { ...playerOf(fight), ...walked });
    run(fight, 0.34);

    const far = fight.called.thrownAxes.map((axe) => metersBetween(axe, walked));

    expect(far).toHaveLength(1);
    expect(Math.max(...far)).toBeLessThan(1.2);
  });

  test("leaves her without a common attack until it comes back", () => {
    const fight = meet([stand("enemy-0", "stoneCashew", 3)]);

    press(fight, "whirlwind", 0.45);

    expect(hitsOf(press(fight, "swing", 0.35), "cleave")).toEqual([]);

    run(fight, 0.5);

    expect(hitsOf(press(fight, "swing", 0.4), "cleave")).toHaveLength(1);
  });

  test("disappears with who left the match", () => {
    const fight = meet([stand("enemy-0", "stoneCashew", 5)]);

    press(fight, "whirlwind", 0.3);

    expect(fight.called.thrownAxes).toHaveLength(1);

    fight.remove("ana");
    fight.step();

    expect(fight.called.thrownAxes).toEqual([]);
  });
});

describe("the bleeding", () => {
  test("takes 4 per second for 4 seconds, and fills no power", () => {
    const wound = { bleedSteps: stepsIn(4), woundedBy: "ana" };
    const fight = meet([stand("enemy-0", "stoneCashew", 9, wound)]);

    expect(damagesOf(run(fight, 6), "bleeding")).toEqual([4, 4, 4, 4]);
    expect(playerOf(fight).power).toBe(0);
  });

  test("is only one in each enemy, whoever opens it, and lasts as a new one", () => {
    const fight = meet([stand("enemy-0", "stoneCashew", 5)]);

    fight.place("bia", placePlayer(HERE, { hero: "vampireMaid" }));
    press(fight, "whirlwind", 1.5);

    const events = press(fight, "whirlwind", 6, { who: "bia" });
    const drops = hitsOf(events, "bleeding");

    // While both throws are in the air, no second has more than one drop.
    expect(drops.length).toBeLessThanOrEqual(5);
    expect(drops.at(-1)?.who).toBe("bia");
    expect(enemyOf(fight).bleedSteps).toBe(0);
  });

  test("does not stop the attack of anybody, and defeats for who opened it", () => {
    const wound = { bleedSteps: 1, woundedBy: "ana", health: 4 };
    const events = run(meet([stand("enemy-0", "cashew", 9, wound)]), 0.1);

    expect(events.find((event) => event.kind === "defeated")?.who).toBe("ana");

    const chasing = {
      bleedSteps: 1,
      woundedBy: "ana",
      action: { kind: "chase", steps: 0 },
    } as const;
    const fight = meet([stand("enemy-0", "cashew", 8, chasing)]);

    fight.step();

    expect(enemyOf(fight).action.kind).toBe("chase");
  });
});

describe("the pounce", () => {
  test("lands beside who is pointed at, and leaves them dizzy for 0.8 seconds", () => {
    const awake = { action: { kind: "rest", steps: 0 } } as const;
    const fight = meet([stand("enemy-0", "cashew", 5, awake)]);
    const target = pointAhead(HERE, 0, 5);
    const events = press(fight, "dash", BAT_POUNCE.landsAt + 0.05, { target });

    expect(damagesOf(events, "batPounce")).toEqual([BAT_POUNCE.damage]);
    expect(metersBetween(playerOf(fight), HERE)).toBeGreaterThan(3);
    expect(enemyOf(fight).action.kind).toBe("dizzy");

    run(fight, 0.7);
    expect(enemyOf(fight).action.kind).toBe("dizzy");

    run(fight, 0.15);
    expect(enemyOf(fight).action.kind).not.toBe("dizzy");
  });

  test("takes 40 from who bleeds, and leaves the wound open", () => {
    const wound = { bleedSteps: stepsIn(4), woundedBy: "ana" };
    const fight = meet([stand("enemy-0", "stoneCashew", 5, wound)]);
    const events = press(fight, "dash", BAT_POUNCE.landsAt + 0.05, {
      target: pointAhead(HERE, 0, 5),
    });

    expect(damagesOf(events, "batPounce")).toEqual([40]);
    expect(enemyOf(fight).bleedSteps).toBeGreaterThan(stepsIn(3));
  });

  test("opens no wound by itself", () => {
    const fight = meet([stand("enemy-0", "stoneCashew", 5)]);

    press(fight, "dash", BAT_POUNCE.landsAt + 0.05, { target: pointAhead(HERE, 0, 5) });

    expect(enemyOf(fight).bleedSteps).toBe(0);
  });

  test("does not make a boss dizzy", () => {
    const awake = { action: { kind: "rest", steps: 0 } } as const;
    const fight = meet([stand("enemy-0", "stoneCashew", 5, awake)]);

    press(fight, "dash", BAT_POUNCE.landsAt + 0.05, { target: pointAhead(HERE, 0, 5) });

    expect(enemyOf(fight).health).toBe(ENEMIES.stoneCashew.health - BAT_POUNCE.damage);
    expect(enemyOf(fight).action.kind).not.toBe("dizzy");
  });

  test("a common cut does not wake up who is dizzy", () => {
    const dizzy = { action: { kind: "dizzy", steps: 0, seconds: 0.8 } } as const;
    const fight = meet([stand("enemy-0", "cashew", 2, dizzy)]);

    expect(hitsOf(press(fight, "swing", 0.3))).toHaveLength(1);
    expect(enemyOf(fight).action.kind).toBe("dizzy");
  });
});

describe("the bats", () => {
  test("bite for 3, and for 36 at most", () => {
    const fight = meet([stand("enemy-0", "stoneCashew", 3)]);
    const bites = damagesOf(press(fight, "parry", 8), "batBite");

    expect(new Set(bites)).toEqual(new Set([BAT_FLOCK.damage]));
    expect(bites.reduce((sum, damage) => sum + damage, 0)).toBe(36);
    expect(fight.called.batFlocks).toEqual([]);
  });

  test("open a wound with each bite", () => {
    const fight = meet([stand("enemy-0", "stoneCashew", 4)]);

    expect(damagesOf(press(fight, "parry", 0.8), "batBite")).toHaveLength(1);
    expect(enemyOf(fight)).toMatchObject({ woundedBy: "ana" });
    expect(enemyOf(fight).bleedSteps).toBeGreaterThan(0);
  });

  test("bite two enemies when there are two, and nobody farther than 5 meters", () => {
    const near = [stand("enemy-0", "stoneCashew", 3), stand("enemy-1", "stoneCashew", -3)];
    const bitten = hitsOf(press(meet(near), "parry", 2), "batBite").map(({ foe }) => foe);

    expect(new Set(bitten)).toEqual(new Set(["enemy-0", "enemy-1"]));

    const edge = meet([stand("enemy-0", "stoneCashew", 5)]);

    expect(hitsOf(press(edge, "parry", 1), "batBite")).not.toEqual([]);

    const far = meet([stand("enemy-0", "stoneCashew", 7)]);

    expect(hitsOf(press(far, "parry", 7), "batBite")).toEqual([]);
  });
});

describe("the night of the bat", () => {
  test("waits for 200 of damage", () => {
    const almost = meet([], { power: NIGHTFALL.damageToFill - 1 });
    const full = meet([], { power: NIGHTFALL.damageToFill });

    press(almost, "skySword", 0.1);
    press(full, "skySword", 0.1);

    expect(playerOf(almost).action.kind).toBe("free");
    expect(playerOf(full).action.kind).toBe("nightfall");
  });

  test("hurts everybody around, and does not fill itself again", () => {
    const around = [stand("enemy-0", "stoneCashew", 4), stand("enemy-1", "stoneCashew", -4)];
    const fight = meet(around, { power: NIGHTFALL.damageToFill });

    expect(damagesOf(press(fight, "skySword", 0.6), "nightfall")).toEqual([50, 50]);
    expect(playerOf(fight).power).toBe(0);
  });
});

describe("the health of the night", () => {
  test("gives 10 of health, 5 more for each enemy, and never more than 20", () => {
    const openAmong = (count: number): number => {
      const around = Array.from({ length: count }, (_, index) =>
        stand(`enemy-${index}`, "stoneCashew", 0, pointAhead(HERE, index * 2, 3.5)),
      );
      const fight = meet(around, { power: NIGHTFALL.damageToFill, health: 40, ...BREATHLESS });
      const events = press(fight, "skySword", NIGHTFALL.landsAt + 0.05);
      const [fed] = events.filter((event) => event.kind === "fed");

      expect(fed).toMatchObject({ who: "ana", isOpening: true });
      expect(fed?.sources).toHaveLength(count);

      return playerOf(fight).health - 40;
    };

    expect([0, 1, 2, 3].map(openAmong)).toEqual([10, 15, 20, 20]);
  });

  test("gives back 15% of what the cuts, the skills, the bats and the blood take", () => {
    const healedBy = (want: Want, seconds: number, kind: StrikeKind): unknown[] => {
      const fight = meet([stand("enemy-0", "kingCashew", 4)], { ...IN_NIGHT, health: 20 });
      const events = press(fight, want, seconds, { target: pointAhead(HERE, 0, 4) });
      const [fed] = events.filter((event) => event.kind === "fed");

      return [damagesOf(events, kind)[0], fed?.health];
    };

    const [axe, fromAxe] = healedBy("whirlwind", 0.8, "thrownAxe");
    const [pounce, fromPounce] = healedBy("dash", 0.5, "batPounce");
    const [bite, fromBite] = healedBy("parry", 0.8, "batBite");

    expect([axe, pounce, bite]).toEqual([20, 32, 6]);
    expect(fromAxe).toBeCloseTo(3);
    expect(fromPounce).toBeCloseTo(4.8);
    expect(fromBite).toBeCloseTo(0.9);

    const wound = { bleedSteps: 1, woundedBy: "ana" };
    const cutting = meet([stand("enemy-0", "kingCashew", 3)], { ...IN_NIGHT, health: 20 });
    const bleeding = meet([stand("enemy-0", "kingCashew", 9, wound)], { ...IN_NIGHT, health: 20 });

    press(cutting, "swing", 0.3);
    run(bleeding, 0.1);

    expect(playerOf(cutting).health).toBeCloseTo(20 + 16 * BAT_NIGHT.healsShare);
    expect(playerOf(bleeding).health).toBeCloseTo(20 + 8 * BAT_NIGHT.healsShare);
  });

  test("only drinks the health that an enemy still had", () => {
    const fight = meet([stand("enemy-0", "cashew", 2, { health: 4 })], { ...IN_NIGHT, health: 20 });

    press(fight, "swing", 0.3);

    expect(playerOf(fight).health).toBeCloseTo(20 + 4 * BAT_NIGHT.healsShare);
  });

  test("never gives more than 25, with the opening, and then says nothing more", () => {
    const around = [stand("enemy-0", "kingCashew", 3), stand("enemy-1", "kingCashew", -3)];
    const fight = meet(around, { power: NIGHTFALL.damageToFill, health: 20, ...BREATHLESS });

    press(fight, "skySword", 1.05);
    expect(playerOf(fight).health).toBe(40);

    combo(fight);
    combo(fight);
    expect(playerOf(fight).health).toBeCloseTo(45);
    expect(playerOf(fight).night.steps).toBeGreaterThan(0);

    expect(combo(fight).filter((event) => event.kind === "fed")).toEqual([]);
  });
});

describe("what the night changes", () => {
  test("makes the wounds and the bats hurt twice as much, and nothing else", () => {
    const wound = { bleedSteps: stepsIn(4), woundedBy: "ana" };
    const fight = meet([stand("enemy-0", "kingCashew", 3, wound)], IN_NIGHT);
    const events = press(fight, "parry", 3);

    expect(new Set(damagesOf(events, "bleeding"))).toEqual(new Set([8]));
    expect(new Set(damagesOf(events, "batBite"))).toEqual(new Set([6]));
    expect(damagesOf(press(fight, "swing", 0.3), "cleave")).toEqual([16]);
  });

  test("lets her call the bats again at once, and no other skill", () => {
    const { waits: ready } = playerOf(meet([]));
    const waits = { ...ready, whirlwind: 400, dash: 300, parry: 500, drink: 200 };
    const fight = meet([], { power: NIGHTFALL.damageToFill, waits });

    press(fight, "skySword", 0.1);

    const after = playerOf(fight).waits;

    expect(after.parry).toBe(0);
    expect(after.whirlwind).toBeGreaterThan(390);
    expect(after.dash).toBeGreaterThan(290);
    expect(after.drink).toBeGreaterThan(190);
  });

  test("never has more than two bats of the same person", () => {
    const fight = meet([], { power: NIGHTFALL.damageToFill });

    press(fight, "parry", 0.6);
    press(fight, "skySword", 1);
    press(fight, "parry", 0.6);

    expect(playerOf(fight).waits.parry).toBeGreaterThan(0);
    expect(fight.called.batFlocks).toHaveLength(1);
  });

  test("lasts 8 seconds, and nothing fills the next one before its end", () => {
    const fight = meet([stand("enemy-0", "kingCashew", 3)], { power: NIGHTFALL.damageToFill });

    press(fight, "parry", 0.6);
    press(fight, "skySword", NIGHTFALL.landsAt);
    expect(playerOf(fight).night.steps).toBeGreaterThan(0);

    for (let blow = 0; blow < 7; blow += 1) {
      press(fight, "swing", 1);
    }

    run(fight, 0.9);
    expect(playerOf(fight).night.steps).toBeGreaterThan(0);
    expect(playerOf(fight).power).toBe(0);

    run(fight, 0.2);
    expect(playerOf(fight).night).toEqual({ steps: 0, heals: 0 });

    press(fight, "swing", 0.4);
    expect(playerOf(fight).power).toBeGreaterThan(0);
  });

  test("gives nothing to who is whole, and keeps it for later", () => {
    const fight = meet([stand("enemy-0", "kingCashew", 3)], { power: NIGHTFALL.damageToFill });

    press(fight, "skySword", 1.1);
    press(fight, "swing", 0.5);

    expect(playerOf(fight)).toMatchObject({
      health: FULL_HEALTH,
      night: { heals: BAT_NIGHT.healsAtMost },
    });
  });
});

test("what a skill shows before it starts is where it lands", () => {
  const caller = placePlayer(HERE, { hero: "vampireMaid" });
  const command: Command = { ...STANDING, target: pointAhead(HERE, 0, 5) };
  const pounce = reachOfSkill(caller, "dash", command, []);
  const fight = meet([]);

  press(fight, "dash", BAT_POUNCE.landsAt, command);

  expect(metersBetween(pounce.to, playerOf(fight))).toBeLessThan(0.1);
  expect(reachOfSkill(caller, "whirlwind", command, [])).toMatchObject({
    shape: "run",
    halfWidth: THROWN_AXE.halfWidth,
  });
  expect(reachOfSkill(caller, "skySword", command, [])).toMatchObject({
    to: HERE,
    halfWidth: NIGHTFALL.reach,
    isReady: false,
  });
});
