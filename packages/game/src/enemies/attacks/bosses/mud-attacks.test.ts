import { describe, expect, test } from "bun:test";

import { Fight } from "../../../fight";
import { type GroundPoint, headingTo, metersBetween, pointAhead } from "../../../geometry/shapes";
import { PLACES } from "../../../map/places";
import type { MatchEvent } from "../../../match-event";
import { STANDING } from "../../../players/command";
import { mostHealthOf, placePlayer, type Player, SAP } from "../../../players/player";
import { stepsIn } from "../../../time";
import { type Enemy, hangEnemy, isMarked } from "../../enemy";
import { PUDDLE, type Puddle } from "../../ground/puddles";
import { Horde } from "../../horde";
import { OUTBURST_WAIT_SECONDS } from "../../mind/outburst";
import { type AttackKind, ATTACKS } from "../attacks";
import { middleOf } from "../shape";

/** Open ground, with nothing to bump into. */
const FIELD: GroundPoint = PLACES.stoneCircle;
const ID = "mini-boss-0";
const AWAY: GroundPoint = pointAhead(FIELD, 0, 12);
const PAUSED = { action: { kind: "frozen", steps: 0, seconds: 60 } } as const;
const KILL = { who: "ana", strike: "swing", damage: 5000, from: FIELD } as const;

function swampKing(more: Partial<Enemy> = {}): Enemy {
  const enemy = hangEnemy({
    id: ID,
    kind: "mudCashew",
    phase: 1,
    perch: { ...FIELD, height: 0 },
    home: FIELD,
    heading: 0,
  });

  return { ...enemy, action: { kind: "chase", steps: 0 }, ...more };
}

/** The boss when it is time for its great moment. */
function furious(more: Partial<Enemy> = {}): Enemy {
  return swampKing({ health: 200, isAngry: true, ...more });
}

function attacking(attack: AttackKind, target: GroundPoint, left = 0): Partial<Enemy> {
  const action = { kind: "attack", steps: 0, attack, from: { ...FIELD }, target, left } as const;

  return { action, lastAttack: attack, heading: headingTo(FIELD, target) };
}

function bursting(attack: "geysers" | "greatCroak", spots: readonly GroundPoint[]): Partial<Enemy> {
  return {
    action: { kind: "attack", steps: 0, attack, from: FIELD, target: FIELD, left: 0, spots },
  };
}

function mudAt(spot: GroundPoint, id = "mud"): Puddle {
  return { id, foe: ID, x: spot.x, z: spot.z, steps: 0 };
}

interface Scene {
  readonly fight: Fight;
  readonly horde: Horde;
}

function meet(
  boss: Enemy,
  people: Readonly<Record<string, GroundPoint>>,
  puddles: readonly Puddle[] = [],
): Scene {
  const horde = new Horde([boss]);
  const fight = new Fight(1, horde);

  horde.puddles = puddles;

  for (const [id, spot] of Object.entries(people)) {
    fight.place(id, placePlayer(spot, { hero: "swordswoman" }));
  }

  return { fight, horde };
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

function attackOf(fight: Fight): AttackKind | null {
  const { action } = bossOf(fight);

  return isMarked(action) ? action.attack : null;
}

function hurtBy(events: readonly MatchEvent[], who: string): number[] {
  return events.flatMap((event) =>
    event.kind === "hurt" && event.who === who ? [event.damage] : [],
  );
}

function put(fight: Fight, id: string, more: Partial<Player>): void {
  fight.place(id, { ...personOf(fight, id), ...more });
}

/** One of the patches of mud, in the order in which they came. */
function mudOf(horde: Horde, index: number): Puddle {
  const puddle = horde.puddles.at(index);

  if (puddle === undefined) {
    throw new Error(`There is no mud ${index}.`);
  }

  return puddle;
}

/** Where the boss said that the mud is going to burst. */
function spotsOf(fight: Fight): readonly GroundPoint[] {
  const { action } = bossOf(fight);

  return isMarked(action) ? (action.spots ?? []) : [];
}

/** How far somebody is from the middle of the widest mark of an attack, at most. */
function widestOf(attack: AttackKind): number {
  const spot = pointAhead(FIELD, 0, 5);
  const zones = ATTACKS[attack].zones({ from: FIELD, target: spot, spots: [spot] });

  return Math.max(...zones.map(({ shape }) => (shape.kind === "arc" ? shape.radius : Infinity)));
}

/** The steps in which its great moment begins. */
function beginningsOf(horde: Horde, seconds: number): number[] {
  const prey = pointAhead(FIELD, 0, 5);

  return Array.from({ length: stepsIn(seconds) }, (_, step) => step).filter(() => {
    horde.step([prey]);

    const action = horde.enemies[0]?.action;
    const isFirst = action?.kind === "windup" && action.attack === "mudFrenzy";

    return isFirst && action.steps === 0 && action.left === 4;
  });
}

/** Each attack that the boss announces until it lies down, with where it aims. */
function announcedUntilTired(fight: Fight): { attack: AttackKind; target: GroundPoint }[] {
  const seen: { attack: AttackKind; target: GroundPoint }[] = [];

  runUntil(fight, () => {
    const { action } = bossOf(fight);

    if (action.kind === "windup" && action.steps === 0) {
      seen.push({ attack: action.attack, target: action.target });
    }

    return action.kind === "tired";
  });

  return seen;
}

describe("the spit", () => {
  test("comes three times, aims again before each one, and each one leaves mud there", () => {
    const first = pointAhead(FIELD, 0, 6);
    const second = pointAhead(FIELD, 2, 6);
    const { fight, horde } = meet(swampKing(attacking("mudSpit", first, 2)), { ana: first });

    runUntil(fight, () => horde.puddles.length === 1, 1);
    put(fight, "ana", second);
    runUntil(fight, () => horde.puddles.length === 3, 4);

    expect(mudOf(horde, 0)).toMatchObject(first);
    expect(metersBetween(mudOf(horde, 1), second)).toBeLessThan(0.1);
  });

  test("poisons who takes it, and the geysers come at once", () => {
    const spot = pointAhead(FIELD, 0, 6);
    const { fight } = meet(swampKing(attacking("mudSpit", spot)), { ana: spot });

    runUntil(fight, () => attackOf(fight) !== "mudSpit", 3);
    fight.step();

    expect(personOf(fight, "ana").ailment?.kind).toBe("poisoned");
    expect(attackOf(fight)).toBe("geysers");
  });
});

test("the slide leaves three patches of mud along its way", () => {
  const target = pointAhead(FIELD, 0, 6);
  const { fight, horde } = meet(swampKing(attacking("mudSlide", target)), {
    ana: pointAhead(FIELD, 2, 8),
  });

  run(fight, 0.8);

  const metersAhead = horde.puddles.map((puddle) => metersBetween(FIELD, puddle));

  expect(horde.puddles).toHaveLength(3);
  expect(metersAhead).toEqual(metersAhead.toSorted((one, other) => one - other));
});

describe("the mud on the ground", () => {
  test("poisons who stays on it, and for four seconds more", () => {
    const { fight } = meet(swampKing(PAUSED), { ana: AWAY }, [mudAt(AWAY)]);

    run(fight, 6);
    expect(personOf(fight, "ana").ailment?.kind).toBe("poisoned");

    put(fight, "ana", pointAhead(AWAY, 0, 4));
    run(fight, 3.4);
    expect(personOf(fight, "ana").ailment?.kind).toBe("poisoned");

    run(fight, 0.7);
    expect(personOf(fight, "ana").ailment).toBeNull();
  });

  test("keeps taking health from who never leaves", () => {
    const { fight } = meet(swampKing(PAUSED), { ana: AWAY }, [mudAt(AWAY)]);
    const { health } = personOf(fight, "ana");

    run(fight, 6);

    expect(health - personOf(fight, "ana").health).toBeGreaterThanOrEqual(20);
  });

  test("does nothing to who rolls over it", () => {
    const start = pointAhead(AWAY, 0, 2.1);
    const { fight } = meet(swampKing(PAUSED), { ana: start }, [mudAt(AWAY)]);
    const back = { x: AWAY.x - start.x, z: AWAY.z - start.z };
    const meters = Math.hypot(back.x, back.z);

    fight.wish("ana", {
      ...STANDING,
      walk: { x: back.x / meters, z: back.z / meters },
      wants: ["dodge"],
    });

    const events = run(fight, 0.37);

    expect(metersBetween(start, personOf(fight, "ana"))).toBeGreaterThan(2.5);
    expect(events.filter(({ kind }) => kind === "afflicted")).toEqual([]);
  });

  test("dries after twelve seconds", () => {
    const { fight, horde } = meet(swampKing(PAUSED), { ana: FIELD }, [mudAt(AWAY)]);

    run(fight, PUDDLE.lastsSeconds - 0.1);
    expect(horde.puddles).toHaveLength(1);

    run(fight, 0.2);
    expect(horde.puddles).toEqual([]);
  });

  test("is never in more than six places: one more dries the oldest", () => {
    const old = Array.from({ length: PUDDLE.most }, (_, index) =>
      mudAt(pointAhead(FIELD, index, 9), `old-${index}`),
    );
    const spot = pointAhead(FIELD, 0, 5);
    const { fight, horde } = meet(swampKing(attacking("mudSpit", spot)), { ana: AWAY }, old);

    run(fight, 0.6);

    const ids = horde.puddles.map(({ id }) => id);

    expect(ids).toHaveLength(PUDDLE.most);
    expect(ids).not.toContain("old-0");
    expect(ids).toContain("old-1");
  });

  test("goes away with its boss", () => {
    const { fight, horde } = meet(swampKing({ ...PAUSED, outburstWait: 600 }), { ana: AWAY }, [
      mudAt(AWAY),
    ]);

    horde.hurt(ID, KILL);
    run(fight, 0.1);

    expect(horde.puddles).toEqual([]);
  });
});

describe("the geysers", () => {
  const spot = pointAhead(FIELD, 0, 6);
  const spots = [spot, pointAhead(FIELD, 2, 6)];
  const puddles = spots.map((spot, index) => mudAt(spot, `mud-${index}`));

  test("are not called without mud", () => {
    const { fight } = meet(swampKing(), { ana: pointAhead(FIELD, 0, 5) });
    const called = new Set<AttackKind | null>();

    for (let step = 0; step < stepsIn(1); step += 1) {
      fight.step();
      called.add(attackOf(fight));
    }

    expect(called).not.toContain("geysers");
  });

  test("burst where the marks were, in a bigger circle, and take the mud away", () => {
    const beside = pointAhead(spot, 0, PUDDLE.burstRadius - 0.3);
    const outside = pointAhead(spot, 0, PUDDLE.burstRadius + 1);
    const { fight, horde } = meet(
      swampKing(bursting("geysers", spots)),
      { ana: beside, bia: outside },
      puddles,
    );
    const marks = ATTACKS.geysers.zones({ from: FIELD, target: FIELD, spots });

    const events = run(fight, 0.3);

    expect(marks.map(({ shape }) => middleOf(shape))).toMatchObject(spots);
    expect(hurtBy(events, "ana")).toHaveLength(1);
    expect(hurtBy(events, "bia")).toEqual([]);
    expect(personOf(fight, "ana").ailment?.kind).toBe("poisoned");
    expect(horde.puddles).toEqual([]);
  });

  test("give a second of warning in the day, and less at night", () => {
    const secondsOf = (phase: 1 | 2): number => {
      const { fight } = meet(swampKing({ phase, ...attacking("mudSpit", spot) }), { ana: spot });

      runUntil(fight, () => attackOf(fight) === "geysers", 3);

      let steps = 0;

      while (fight.readSurroundings().puddles.length > 0) {
        fight.step();
        steps += 1;
      }

      return steps / stepsIn(1);
    };

    expect(secondsOf(1)).toBeCloseTo(1, 1);
    expect(secondsOf(2)).toBeLessThan(0.9);
  });

  test("leave time to walk out of the mud", () => {
    const { fight } = meet(swampKing(attacking("mudSpit", spot)), { ana: spot });

    runUntil(fight, () => attackOf(fight) === "geysers", 3);
    fight.wish("ana", { ...STANDING, walk: { x: 1, z: 0 } });

    const events = runUntil(fight, () => attackOf(fight) !== "geysers", 3);

    expect(hurtBy(events, "ana").filter((damage) => damage > 2)).toEqual([]);
  });
});

describe("the health that the mud takes", () => {
  const spots = [AWAY];

  function burstOnPoisoned(sapped = 0): { scene: Scene; events: MatchEvent[] } {
    const scene = meet(
      swampKing({ ...bursting("geysers", spots), outburstWait: 600 }),
      { ana: AWAY, bia: AWAY },
      [],
    );

    put(scene.fight, "ana", { ailment: { kind: "poisoned", steps: 1 }, sapped });

    return { scene, events: run(scene.fight, 0.3) };
  }

  test("is a tenth of the most, and only from who was poisoned before", () => {
    const whole = mostHealthOf(placePlayer(AWAY, { hero: "swordswoman" }));

    const { scene, events } = burstOnPoisoned();

    expect(mostHealthOf(personOf(scene.fight, "ana"))).toBe(Math.round(whole * (1 - SAP.share)));
    expect(mostHealthOf(personOf(scene.fight, "bia"))).toBe(whole);
    expect(events.filter(({ kind }) => kind === "sapped")).toMatchObject([
      { who: "ana", health: whole * SAP.share },
    ]);
  });

  test("stops after the third time", () => {
    const { scene, events } = burstOnPoisoned(SAP.most);

    expect(personOf(scene.fight, "ana").sapped).toBe(SAP.most);
    expect(events.map(({ kind }) => kind)).not.toContain("sapped");
  });

  test("comes back when the boss falls", () => {
    const spot = pointAhead(FIELD, 0, 1.6);
    const { fight } = meet(swampKing({ ...PAUSED, health: 1, outburstWait: 600 }), {
      ana: spot,
      bia: AWAY,
    });

    put(fight, "ana", { sapped: 2, heading: headingTo(spot, FIELD) });
    put(fight, "bia", { sapped: 1 });
    fight.wish("ana", { ...STANDING, wants: ["swing"] });

    const events = run(fight, 1);

    expect(events.map(({ kind }) => kind)).toContain("defeated");
    expect(personOf(fight, "ana").sapped).toBe(0);
    expect(personOf(fight, "bia").sapped).toBe(0);
  });
});

describe("the great moment", () => {
  test("is five leaps and a croak, and then it lies down for four seconds", () => {
    const { fight, horde } = meet(furious(), { ana: pointAhead(FIELD, 0, 5) });

    const announced = announcedUntilTired(fight);

    expect(announced.map(({ attack }) => attack)).toEqual([
      ...Array.from({ length: 5 }, () => "mudFrenzy" as const),
      "greatCroak",
    ]);
    expect(horde.puddles).toEqual([]);

    run(fight, 3.9);
    expect(bossOf(fight).action.kind).toBe("tired");

    run(fight, 0.2);
    expect(bossOf(fight).action.kind).not.toBe("tired");
  });

  test.each([1, 2, 4])("leaps onto everybody of a group of %d", (size) => {
    const people = Object.fromEntries(
      Array.from({ length: size }, (_, index) => [
        `hero-${index}`,
        pointAhead(FIELD, (index * Math.PI) / 2, 7),
      ]),
    );
    const { fight } = meet(furious(), people);

    const targets = announcedUntilTired(fight).filter(({ attack }) => attack === "mudFrenzy");
    const hunted = Object.values(people).filter((spot) =>
      targets.some(({ target }) => metersBetween(target, spot) < 1.5),
    );

    expect(hunted).toHaveLength(size);
  });

  test("every mark of the croak is on a mud that a leap left", () => {
    const { fight, horde } = meet(furious(), { ana: pointAhead(FIELD, 0, 5) });

    runUntil(fight, () => attackOf(fight) === "greatCroak");

    expect(spotsOf(fight)).toHaveLength(5);
    expect(spotsOf(fight)).toMatchObject(horde.puddles.map(({ x, z }) => ({ x, z })));
  });
});

describe("the course of the great moment", () => {
  test("cannot be stopped, and happens before the boss falls", () => {
    const { fight, horde } = meet(swampKing(), { ana: pointAhead(FIELD, 0, 5) });
    const seen = new Set<AttackKind | null>();

    runUntil(fight, () => {
      horde.hurt(ID, KILL);
      put(fight, "ana", { health: 100 });
      seen.add(attackOf(fight));

      return horde.healthOf(ID) === 0;
    });

    expect(seen).toContain("mudFrenzy");
    expect(seen).toContain("greatCroak");
  });

  test("comes back after the wait", () => {
    const { horde } = meet(furious({ outburstWait: stepsIn(OUTBURST_WAIT_SECONDS) }), {});
    const [first = 0, second = 0, ...others] = beginningsOf(horde, OUTBURST_WAIT_SECONDS * 3.5);

    expect(others).toEqual([]);
    expect(second - first).toBeGreaterThan(stepsIn(OUTBURST_WAIT_SECONDS));
  });

  test("goes on when somebody leaves and somebody else enters", () => {
    const { fight } = meet(furious(), {
      ana: pointAhead(FIELD, 0, 6),
      bia: pointAhead(FIELD, 2, 6),
    });

    runUntil(fight, () => fight.readSurroundings().puddles.length === 2);
    fight.remove("ana");
    fight.place("caio", placePlayer(pointAhead(FIELD, 4, 6), { hero: "swordswoman" }));

    const attacks = announcedUntilTired(fight).map(({ attack }) => attack);

    expect(attacks.at(-1)).toBe("greatCroak");
  });

  test("ends, with its mud, when the whole group falls", () => {
    const { fight } = meet(furious(), { ana: pointAhead(FIELD, 0, 6) });

    runUntil(fight, () => fight.readSurroundings().puddles.length === 2);
    put(fight, "ana", { health: 1 });
    run(fight, 30);

    expect(fight.readSurroundings().puddles).toEqual([]);
    expect(attackOf(fight)).toBeNull();
  });
});

test.each(["bellyHops", "mudSpit", "geysers", "mudFrenzy", "greatCroak"] as const)(
  "a roll gets out of every mark of %s",
  (attack) => {
    const rollMeters = 4;

    expect(widestOf(attack)).toBeLessThan(rollMeters);
  },
);
