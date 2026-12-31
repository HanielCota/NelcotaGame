import { describe, expect, test } from "bun:test";

import type { Foe } from "../../combat/foe";
import { deflect } from "../../combat/received/parry";
import { type AttackKind, ATTACKS } from "../../enemies/attacks/attacks";
import { targetOf } from "../../enemies/attacks/choose-attack";
import { BOSSES } from "../../enemies/bosses";
import { type Enemy, hangEnemy } from "../../enemies/enemy";
import { Horde } from "../../enemies/horde";
import { type BossKind, ENEMIES } from "../../enemies/traits";
import { Fight } from "../../fight";
import { pointAhead } from "../../geometry/shapes";
import { PLACES } from "../../map/places";
import type { MatchEvent } from "../../match-event";
import { stepsIn } from "../../time";
import { type Command, STANDING, type Want } from "../command";
import type { HeroKind } from "../hero";
import { placePlayer, type Player } from "../player";
import { RUN_METERS_PER_SECOND, stepPlayer } from "../step-player";
import { afflictPlayer, AILMENT_KINDS, type AilmentKind, AILMENTS, DRAIN } from "./ailments";
import { hurtPlayer } from "./health";

const NOBODY: readonly Foe[] = [];
const RUNNING: Command = { ...STANDING, walk: { x: 1, z: 0 } };
const FIELD = PLACES.stoneCircle;

function suffering(kind: AilmentKind, hero: HeroKind = "swordswoman"): Player {
  return afflictPlayer(placePlayer(FIELD, { hero }), kind);
}

function live(player: Player, seconds: number, command: Command = STANDING): Player {
  return Array.from({ length: stepsIn(seconds) }).reduce<Player>(
    (now) => stepPlayer(now, command, NOBODY),
    player,
  );
}

function asking(want: Want): Command {
  return { ...RUNNING, wants: [want] };
}

test.each(AILMENT_KINDS)("being %s ends by itself, and leaves no mark on the pace", (kind) => {
  const { seconds } = AILMENTS[kind];
  const almost = live(suffering(kind), seconds - 0.1);
  const later = live(almost, 0.5, RUNNING);

  expect(almost.ailment?.kind).toBe(kind);
  expect(later.ailment).toBeNull();
  expect(later.speed).toBeCloseTo(RUN_METERS_PER_SECOND, 0);
});

test.each(["rooted", "frozen", "gilded"] as const)("who is %s stays in place", (kind) => {
  expect(live(suffering(kind), 0.8, { ...RUNNING, isSprinting: true })).toMatchObject(FIELD);
});

test("who is dazed walks slowly, and sprinting does not help", () => {
  const walked = live(suffering("dazed"), 0.8, RUNNING);
  const sprinted = live(suffering("dazed"), 0.8, { ...RUNNING, isSprinting: true });

  expect(walked.speed).toBeGreaterThan(1);
  expect(walked.speed).toBeLessThan(RUN_METERS_PER_SECOND / 2);
  expect(sprinted.speed).toBeCloseTo(walked.speed);
});

describe("the thorns hold only the feet", () => {
  test.each([
    ["swordswoman", "dodge"],
    ["swordswoman", "dash"],
    ["iceArcher", "dodge"],
    ["iceArcher", "parry"],
  ] as const)("the %s cannot use the %s", (hero, want) => {
    expect(stepPlayer(suffering("rooted", hero), asking(want), NOBODY).action.kind).toBe("free");
  });

  test.each([
    ["swordswoman", "swing"],
    ["swordswoman", "parry"],
    ["iceArcher", "swing"],
    ["iceArcher", "dash"],
  ] as const)("the %s still uses the %s", (hero, want) => {
    const started = stepPlayer(suffering("rooted", hero), asking(want), NOBODY);

    expect(started.action.kind).not.toBe("free");
    expect(started).toMatchObject(FIELD);
  });
});

test("who answers a blow tears the thorns", () => {
  const guarding = live(suffering("rooted"), 0.05, asking("parry"));
  const answer = deflect(guarding, { id: "foe", x: FIELD.x, z: FIELD.z + 2, radius: 0.5 });

  expect(guarding.ailment?.kind).toBe("rooted");
  expect(answer?.action.kind).toBe("counter");
  expect(answer?.ailment).toBeNull();
});

test("a statue drops what it was doing, and nothing hurts it", () => {
  const striking = stepPlayer(placePlayer(FIELD), asking("swing"), NOBODY);
  const frozen = afflictPlayer(striking, "frozen");

  expect(striking.action.kind).toBe("swing");
  expect(stepPlayer(frozen, asking("swing"), NOBODY).action.kind).toBe("free");
  expect(hurtPlayer(live(frozen, 0.9), 50).health).toBe(frozen.health);
});

test("the poison takes health little by little, and never the last bit", () => {
  const ticks = AILMENTS.poisoned.seconds / DRAIN.everySeconds;
  const poisoned = { ...suffering("poisoned"), breathlessSteps: stepsIn(10) };

  expect(live(poisoned, 4.5).health).toBe(poisoned.health - ticks * DRAIN.poison);
  expect(live({ ...poisoned, health: 5 }, 4.5).health).toBe(DRAIN.leaves);
});

test("a cut takes little from who stops, more from who runs, and never the last bit", () => {
  const ticks = AILMENTS.bleeding.seconds / DRAIN.everySeconds;
  const bleeding = { ...suffering("bleeding"), breathlessSteps: stepsIn(10) };

  expect(live(bleeding, 4.5).health).toBe(bleeding.health - ticks * DRAIN.cutAtRest);
  expect(live(bleeding, 4.5, RUNNING).health).toBe(bleeding.health - ticks * DRAIN.cutInAHurry);
  expect(live({ ...bleeding, health: 5 }, 4.5, RUNNING).health).toBe(DRAIN.leaves);
});

test("the match tells each time that a cut takes health", () => {
  const fight = new Fight(1);

  fight.place("ana", { ...suffering("bleeding"), breathlessSteps: stepsIn(10) });

  const events = Array.from({ length: stepsIn(1.1) }, () => fight.step()).flat();

  expect(events.filter(({ kind }) => kind === "drained")).toEqual([
    { kind: "drained", who: "ana", by: "bleeding", damage: DRAIN.cutAtRest, ...FIELD },
    { kind: "drained", who: "ana", by: "bleeding", damage: DRAIN.cutAtRest, ...FIELD },
  ]);
});

test("nobody gets another one until some time after the first", () => {
  const dazed = suffering("dazed");
  const after = live(dazed, AILMENTS.dazed.seconds + 0.5);

  expect(afflictPlayer(dazed, "frozen")).toBe(dazed);
  expect(afflictPlayer(after, "frozen")).toBe(after);
  expect(afflictPlayer(live(after, 3), "frozen").ailment?.kind).toBe("frozen");
});

test("who falls suffers nothing else", () => {
  const fallen = hurtPlayer(suffering("poisoned"), 1000);

  expect(fallen.ailment).toBeNull();
  expect(afflictPlayer({ ...fallen, resistSteps: 0 }, "rooted").ailment).toBeNull();
});

/** Somebody who stands still in front of a boss that is about to do this. */
function face(kind: BossKind, attack: AttackKind, player: Partial<Player> = {}): MatchEvent[] {
  const home = pointAhead(FIELD, 0, 4);
  const target = targetOf(attack, { ...home, feet: ENEMIES[kind].radius }, FIELD);
  const boss: Enemy = {
    ...hangEnemy({ id: "boss", kind, phase: 1, home, perch: { ...home, height: 0 }, heading: 0 }),
    action: { kind: "windup", steps: 0, attack, from: home, target, left: 0 },
  };
  const fight = new Fight(1, new Horde([boss]));
  const { windupSeconds, seconds } = ATTACKS[attack];

  fight.place("ana", { ...placePlayer(FIELD), ...player });

  return Array.from({ length: stepsIn(windupSeconds + seconds) }, () => fight.step()).flat();
}

function ailmentsIn(events: readonly MatchEvent[]): AilmentKind[] {
  return events.flatMap((event) => (event.kind === "afflicted" ? [event.ailment] : []));
}

describe("the bosses", () => {
  test.each([
    ["stoneCashew", "doubleFist", "dazed"],
    ["mudCashew", "mudSpit", "poisoned"],
    ["goldCashew", "meteor", "gilded"],
    ["queenNut", "thornCage", "rooted"],
    ["queenNut", "thornFan", "bleeding"],
    ["goldCashew", "tripleDash", "bleeding"],
    ["kingCashew", "cashewHail", "frozen"],
  ] as const)("the %s leaves its own mark with the %s: %s", (kind, attack, ailment) => {
    expect(ailmentsIn(face(kind, attack))).toEqual([ailment]);
  });

  test.each(BOSSES)(
    "the %s does it with a few of its attacks, and not with most of them",
    (kind) => {
      const { attacks } = ENEMIES[kind];
      const special = attacks.filter((attack) => ATTACKS[attack].ailment !== undefined);

      expect(special.length).toBeGreaterThan(0);
      expect(special.length).toBeLessThan(attacks.length / 2);
    },
  );

  test("a common attack leaves nothing", () => {
    const events = face("stoneCashew", "quake");

    expect(events.some(({ kind }) => kind === "hurt")).toBe(true);
    expect(ailmentsIn(events)).toEqual([]);
  });

  test("a blow that does not hurt leaves nothing", () => {
    expect(ailmentsIn(face("stoneCashew", "doubleFist", { safeSteps: 1000 }))).toEqual([]);
  });
});
