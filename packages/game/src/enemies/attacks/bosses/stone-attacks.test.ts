import { describe, expect, test } from "bun:test";

import { Fight } from "../../../fight";
import { type GroundPoint, headingTo, metersBetween, pointAhead } from "../../../geometry/shapes";
import { PLACES } from "../../../map/places";
import type { MatchEvent } from "../../../match-event";
import { BODY_RADIUS, fitsBody } from "../../../movement/body";
import { PHASES } from "../../../phase";
import { STANDING } from "../../../players/command";
import { mostHealthOf, placePlayer, type Player } from "../../../players/player";
import { stepsIn } from "../../../time";
import { placeMiniBosses } from "../../bosses";
import { type Enemy, hangEnemy, isMarked } from "../../enemy";
import { ROCK } from "../../ground/rocks";
import { Horde } from "../../horde";
import { OUTBURST_WAIT_SECONDS } from "../../mind/outburst";
import { type AttackKind, ATTACKS } from "../attacks";
import { middleOf } from "../shape";

/** Open ground, with nothing to bump into. */
const FIELD: GroundPoint = PLACES.stoneCircle;
const ID = "mini-boss-0";
const HALF = 280;

/** Far from the middle, and between two of the three rocks. */
const OPEN: GroundPoint = pointAhead(FIELD, Math.PI / 3, 12);

function guard(more: Partial<Enemy> = {}): Enemy {
  const enemy = hangEnemy({
    id: ID,
    kind: "stoneCashew",
    phase: 1,
    perch: { ...FIELD, height: 0 },
    home: FIELD,
    heading: 0,
  });

  return { ...enemy, action: { kind: "chase", steps: 0 }, ...more };
}

/** The boss when it is time for its great moment. */
function furious(more: Partial<Enemy> = {}): Enemy {
  return guard({ health: HALF, isAngry: true, ...more });
}

function attacking(attack: AttackKind, target: GroundPoint): Partial<Enemy> {
  const action = { kind: "attack", steps: 0, attack, from: { ...FIELD }, target, left: 0 } as const;

  return { action, lastAttack: attack, heading: headingTo(FIELD, target) };
}

function meet(boss: Enemy, people: Readonly<Record<string, GroundPoint>>): Fight {
  const fight = new Fight(1, new Horde([boss]));

  for (const [id, spot] of Object.entries(people)) {
    fight.place(id, placePlayer(spot, { hero: "swordswoman" }));
  }

  return fight;
}

function run(fight: Fight, seconds: number): MatchEvent[] {
  return Array.from({ length: stepsIn(seconds) }, () => fight.step()).flat();
}

/** Goes on until this is true. */
function runUntil(fight: Fight, isDone: () => boolean, seconds = 20): MatchEvent[] {
  const events: MatchEvent[] = [];

  for (let step = 0; step < stepsIn(seconds); step += 1) {
    if (isDone()) {
      return events;
    }

    events.push(...fight.step());
  }

  throw new Error(`It did not happen in ${seconds} seconds.`);
}

function bossOf(fight: Fight): Enemy {
  const boss = fight.enemies.find(({ id }) => id === ID);

  if (boss === undefined) {
    throw new Error("The fight has no boss.");
  }

  return boss;
}

function personOf(fight: Fight, id: string): Player {
  const player = fight.players.get(id);

  if (player === undefined) {
    throw new Error(`"${id}" is not in the fight.`);
  }

  return player;
}

/** Puts the boss in another moment of the fight. */
function turnTo(horde: Horde, more: Partial<Enemy>): void {
  Object.assign(horde.find(ID) ?? {}, more);
}

function rocksOf(fight: Fight) {
  return fight.readSurroundings().rocks;
}

function attackOf(fight: Fight): AttackKind | null {
  const { action } = bossOf(fight);

  return isMarked(action) ? action.attack : null;
}

/** Until the three rocks of the great moment are on the ground and the wave is being announced. */
function waitForWave(fight: Fight): void {
  runUntil(fight, () => attackOf(fight) === "shockwave");
}

/** Each attack that the boss announces in this time, and the step when it did it. */
function attacksOf(horde: Horde, seconds: number, everyStep: () => void = () => {}) {
  const seen: { attack: AttackKind; step: number }[] = [];
  let last: AttackKind | null = null;

  for (let step = 0; step < stepsIn(seconds); step += 1) {
    const [boss] = horde.enemies;
    const attack = boss !== undefined && isMarked(boss.action) ? boss.action.attack : null;

    if (attack !== null && attack !== last) {
      seen.push({ attack, step });
    }

    last = attack;
    everyStep();
    horde.step([OPEN]);
  }

  return seen;
}

/** A place with the rock between it and the boss. */
function behind(rock: GroundPoint, meters = 2): GroundPoint {
  return pointAhead(rock, headingTo(FIELD, rock), meters);
}

function put(fight: Fight, id: string, spot: GroundPoint): void {
  fight.place(id, { ...personOf(fight, id), ...spot });
}

function shelterOf(fight: Fight, index: number): GroundPoint {
  const rock = rocksOf(fight)[index];

  if (rock === undefined) {
    throw new Error(`There is no rock ${index}.`);
  }

  return behind(rock);
}

function hurtBy(events: readonly MatchEvent[], who: string): number[] {
  return events.flatMap((event) =>
    event.kind === "hurt" && event.who === who ? [event.damage] : [],
  );
}

describe("the rocks", () => {
  test("three stay on the ground after the rain of stones", () => {
    const fight = meet(guard(attacking("rockfall", pointAhead(FIELD, 0, 5))), {
      ana: pointAhead(FIELD, 0, 2),
    });

    run(fight, 0.4);

    expect(rocksOf(fight)).toHaveLength(3);
  });

  test("a fifth one breaks the oldest", () => {
    const horde = new Horde([guard(attacking("rockfall", pointAhead(FIELD, 0, 5)))]);
    const prey = pointAhead(FIELD, 0, 2);

    Array.from({ length: stepsIn(0.4) }, () => horde.step([prey]));

    const before = horde.rocks.map(({ id }) => id);

    turnTo(horde, attacking("rockfall", pointAhead(FIELD, 1, 5)));

    const deeds = Array.from({ length: stepsIn(0.4) }, () => horde.step([prey])).flat();
    const left = horde.rocks.map(({ id }) => id);

    expect(left).toHaveLength(ROCK.most);
    expect(before.map((id) => left.includes(id))).toEqual([false, false, true]);
    expect(deeds.filter(({ kind }) => kind === "rockBroken")).toHaveLength(2);
  });

  test("nobody walks through one", () => {
    const rock = {
      id: "rock-1",
      foe: ID,
      ...pointAhead(FIELD, 0, 6),
      radius: ROCK.radius,
      steps: 0,
    };
    const horde = new Horde([guard({ action: { kind: "frozen", steps: 0, seconds: 60 } })]);
    const fight = new Fight(1, horde);

    horde.rocks = [rock];
    fight.place("ana", placePlayer(pointAhead(FIELD, 0, 10), { hero: "swordswoman" }));
    fight.wish("ana", { ...STANDING, walk: { x: 0, z: -1 }, isSprinting: true });

    for (let step = 0; step < stepsIn(2); step += 1) {
      fight.step();
      expect(metersBetween(personOf(fight, "ana"), rock)).toBeGreaterThan(
        ROCK.radius + BODY_RADIUS - 0.05,
      );
    }
  });
});

describe("the end of a rock", () => {
  test("a roll that hits one breaks it, and the boss sees stars for two seconds", () => {
    const target = pointAhead(FIELD, 0, 9);
    const horde = new Horde([guard(attacking("boulder", target))]);
    const fight = new Fight(1, horde);

    horde.rocks = [
      { id: "rock-1", foe: ID, ...pointAhead(FIELD, 0, 5), radius: ROCK.radius, steps: 0 },
    ];
    fight.place("ana", placePlayer(target, { hero: "swordswoman" }));

    const events = run(fight, 0.75);

    expect(rocksOf(fight)).toEqual([]);
    expect(events.map(({ kind }) => kind)).toContain("rockBroken");
    expect(bossOf(fight).action).toMatchObject({ kind: "dizzy", seconds: 2 });
    expect(hurtBy(events, "ana")).toEqual([]);
  });

  test("comes when its boss falls", () => {
    const horde = new Horde([guard({ ...attacking("rockfall", FIELD), outburstWait: 60 })]);

    Array.from({ length: stepsIn(0.4) }, () => horde.step([pointAhead(FIELD, 0, 2)]));
    expect(horde.rocks).toHaveLength(3);

    horde.hurt(ID, { who: "ana", strike: "swing", damage: 5000, from: FIELD });
    horde.step([pointAhead(FIELD, 0, 2)]);

    expect(horde.rocks).toEqual([]);
  });
});

test("whom the two fists leave dazed, it rolls over at once", () => {
  const prey = pointAhead(FIELD, 0, 2);
  const fight = meet(guard(attacking("doubleFist", prey)), { ana: prey });

  runUntil(fight, () => attackOf(fight) !== "doubleFist", 3);
  fight.step();

  expect(personOf(fight, "ana").ailment?.kind).toBe("dazed");
  expect(attackOf(fight)).toBe("boulder");
});

test("whom the two fists missed, it does not roll over at once", () => {
  const prey = pointAhead(FIELD, 0, 2);
  const fight = meet(guard(attacking("doubleFist", prey)), { ana: pointAhead(FIELD, Math.PI, 6) });

  runUntil(fight, () => attackOf(fight) !== "doubleFist", 3);
  fight.step();

  expect(attackOf(fight)).toBeNull();
});

describe("the great wave", () => {
  test("starts at half of the health, with three rocks around the middle of its place", () => {
    const aside = pointAhead(FIELD, 2, 8);
    const fight = meet(furious({ ...aside }), { ana: OPEN });

    waitForWave(fight);

    expect(metersBetween(bossOf(fight), FIELD)).toBeLessThan(0.1);
    expect(rocksOf(fight)).toHaveLength(3);
  });

  test("breaks the rocks that were there before, and brings its own", () => {
    const horde = new Horde([furious()]);
    const fight = new Fight(1, horde);

    horde.rocks = [
      { id: "old", foe: ID, ...pointAhead(FIELD, 0, 14), radius: ROCK.radius, steps: 0 },
    ];
    fight.place("ana", placePlayer(pointAhead(FIELD, 0, 10), { hero: "swordswoman" }));
    waitForWave(fight);

    expect(rocksOf(fight).map(({ id }) => id)).not.toContain("old");
    expect(rocksOf(fight)).toHaveLength(3);
  });

  test("hurts who is in the open by most of their health, and nobody behind a rock", () => {
    const start = OPEN;
    const fight = meet(furious(), { ana: start, bia: start, caio: start, davi: start });

    waitForWave(fight);
    put(fight, "ana", shelterOf(fight, 0));
    put(fight, "bia", shelterOf(fight, 1));
    put(fight, "caio", shelterOf(fight, 2));
    put(fight, "davi", pointAhead(FIELD, headingTo(FIELD, shelterOf(fight, 0)), 4));

    const events = runUntil(fight, () => bossOf(fight).action.kind === "tired", 8);

    expect(["ana", "bia", "caio"].flatMap((who) => hurtBy(events, who))).toEqual([]);
    expect(hurtBy(events, "davi")).toEqual([
      Math.round(mostHealthOf(personOf(fight, "davi")) * 0.8),
    ]);
    expect(personOf(fight, "davi").health).toBeGreaterThan(0);
  });

  test("two people fit behind the same rock", () => {
    const start = OPEN;
    const fight = meet(furious(), { ana: start, bia: start });

    waitForWave(fight);

    const shelter = shelterOf(fight, 0);
    const across = headingTo(FIELD, shelter) + Math.PI / 2;

    put(fight, "ana", pointAhead(shelter, across, 0.4));
    put(fight, "bia", pointAhead(shelter, across, -0.4));

    const events = runUntil(fight, () => bossOf(fight).action.kind === "tired", 8);

    expect([...hurtBy(events, "ana"), ...hurtBy(events, "bia")]).toEqual([]);
  });
});

describe("the boss of the great wave", () => {
  test("warns for less time and hurts more after the first phase", () => {
    const fight = meet(furious({ phase: 2 }), { ana: OPEN });

    waitForWave(fight);

    const events: MatchEvent[] = [];
    let steps = 0;

    while (bossOf(fight).action.kind !== "tired") {
      events.push(...fight.step());
      steps += 1;
    }

    expect(steps).toBeLessThan(stepsIn(4.5));
    expect(hurtBy(events, "ana")).toEqual([Math.round(mostHealthOf(personOf(fight, "ana")) * 0.9)]);
  });

  test("breaks its rocks, and leaves the boss tired for four seconds", () => {
    const fight = meet(furious(), { ana: OPEN });

    waitForWave(fight);
    runUntil(fight, () => bossOf(fight).action.kind === "tired", 8);

    expect(rocksOf(fight)).toEqual([]);

    run(fight, 3.9);
    expect(bossOf(fight).action.kind).toBe("tired");

    run(fight, 0.2);
    expect(bossOf(fight).action.kind).not.toBe("tired");
  });

  test("cannot be stopped: nothing hurts the boss before it lands", () => {
    const horde = new Horde([furious()]);
    const blow = { who: "ana", strike: "swing", damage: 5000, from: FIELD } as const;
    // A blow that kills any boss, in every step since the anger begins.
    const seen = attacksOf(horde, 8, () => horde.hurt(ID, blow));

    expect(seen.map(({ attack }) => attack)).toEqual(["rockCall", "shockwave"]);
    expect(horde.healthOf(ID)).toBe(0);
  });

  test("a tired boss feels every blow half as much again", () => {
    const horde = new Horde([
      furious({ outburstWait: 600, action: { kind: "tired", steps: 0, seconds: 4 } }),
    ]);

    expect(horde.shareFelt(ID, { strike: "swing", from: FIELD })).toBe(1.5);
  });

  test("comes back after a while, as many times as the fight lasts", () => {
    const horde = new Horde([furious({ outburstWait: stepsIn(OUTBURST_WAIT_SECONDS) })]);
    const waves = attacksOf(horde, OUTBURST_WAIT_SECONDS * 4.6)
      .filter(({ attack }) => attack === "shockwave")
      .map(({ step }) => step);
    const shortest = waves.reduce(
      ({ before, gap }, step) => ({ before: step, gap: Math.min(gap, step - before) }),
      { before: 0, gap: Infinity },
    );

    expect(waves).toHaveLength(3);
    expect(shortest.gap).toBeGreaterThan(stepsIn(OUTBURST_WAIT_SECONDS));
  });
});

describe("somebody comes or goes during the great wave", () => {
  test("it goes on without who left, and spares who has just entered behind a rock", () => {
    const start = OPEN;
    const fight = meet(furious(), { ana: start, bia: start });

    waitForWave(fight);
    fight.remove("ana");
    fight.place("caio", placePlayer(shelterOf(fight, 0), { hero: "swordswoman" }));

    const events = runUntil(fight, () => bossOf(fight).action.kind === "tired", 8);

    expect(hurtBy(events, "caio")).toEqual([]);
    expect(hurtBy(events, "bia")).toHaveLength(1);
  });

  test("it ends with its rocks when everybody left", () => {
    const horde = new Horde([furious()]);

    Array.from({ length: stepsIn(3) }, () => horde.step([pointAhead(FIELD, 0, 5)]));
    expect(horde.rocks).toHaveLength(3);

    Array.from({ length: stepsIn(12) }, () => horde.step([]));
    expect(horde.rocks).toEqual([]);
  });

  test("a boss that got its health back owes the wave again", () => {
    const horde = new Horde([
      guard({ health: 100, outburstWait: 600, isAngry: true, action: { kind: "calm", steps: 0 } }),
    ]);

    Array.from({ length: stepsIn(20) }, () => horde.step([]));

    expect(horde.enemies[0]).toMatchObject({ isAngry: false, outburstWait: null });
  });
});

test.each(PHASES.flatMap(placeMiniBosses).filter(({ kind }) => kind === "stoneCashew"))(
  "in the phase $phase its three rocks have free ground around its place",
  ({ home }) => {
    const places = ATTACKS.rockCall
      .zones({ from: home, target: home })
      .filter(({ leaves }) => leaves === "rock")
      .map(({ shape }) => middleOf(shape));

    expect(places).toHaveLength(3);
    expect(places.every((place) => fitsBody(place, ROCK.radius))).toBe(true);
  },
);
