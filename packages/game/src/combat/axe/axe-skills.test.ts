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
import { BAT_NIGHT, BAT_POUNCE, CLEAVES, NIGHTFALL, REAP_ON_BLEEDING } from "./axe-skills";
import { BAT_FLOCK } from "./bat-flock";
import { THROWN_AXE } from "./thrown-axe";

const HERE: GroundPoint = PLACES.stoneCircle;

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
    expect(damagesOf(combo(meet([stand("enemy-0", "stoneCashew", 3)])))).toEqual([16, 17, 33]);
  });

  test("gives 40 in the third cut to who bleeds", () => {
    const bleeding = { bleedSteps: stepsIn(4), woundedBy: "ana" };
    const events = combo(meet([stand("enemy-0", "stoneCashew", 3, bleeding)]));

    expect(damagesOf(events, "cleave")).toEqual([16, 17]);
    expect(damagesOf(events, "reap")).toEqual([REAP_ON_BLEEDING]);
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

  test("gives 4 of health for each blow, and never more than 60", () => {
    const night = { steps: stepsIn(60), heals: BAT_NIGHT.healsAtMost };
    const fight = meet([stand("enemy-0", "kingCashew", 3)], {
      night,
      health: 20,
      breathlessSteps: stepsIn(60),
    });

    press(fight, "swing", 0.4);
    expect(playerOf(fight).health).toBe(24);

    for (let turn = 0; turn < 6; turn += 1) {
      combo(fight);
    }

    expect(playerOf(fight).health).toBe(80);
  });

  test("ends after 11 seconds, and gives nothing to who is whole", () => {
    const fight = meet([stand("enemy-0", "kingCashew", 3)], { power: NIGHTFALL.damageToFill });

    press(fight, "skySword", 1.1);
    press(fight, "swing", 0.5);

    expect(playerOf(fight)).toMatchObject({
      health: FULL_HEALTH,
      night: { heals: BAT_NIGHT.healsAtMost },
    });

    run(fight, BAT_NIGHT.seconds);

    expect(playerOf(fight).night).toEqual({ steps: 0, heals: 0 });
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
