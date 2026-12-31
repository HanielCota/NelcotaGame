import { expect, test } from "bun:test";

import { FALLING_SWORD } from "./combat/called/falling-sword";
import { WIND } from "./combat/called/whirlwind";
import { COUNTER, SKY_SWORD, SWINGS, WHIRLWIND } from "./combat/skills";
import { ATTACKS } from "./enemies/attacks/attacks";
import { hideLastBoss, ROSTERS } from "./enemies/bosses";
import { damageOf, type Enemy, hangEnemy } from "./enemies/enemy";
import { Horde } from "./enemies/horde";
import { ENEMIES, type EnemyKind } from "./enemies/traits";
import { Fight } from "./fight";
import { turnBetween } from "./geometry/blend";
import { type GroundPoint, headingTo, pointAhead } from "./geometry/shapes";
import { PLACES } from "./map/places";
import { DUMMY_SPOTS } from "./map/training-yard";
import type { MatchEvent } from "./match-event";
import { type Command, STANDING, type Want } from "./players/command";
import { FULL_HEALTH, placePlayer } from "./players/player";
import { FALL } from "./players/vitals/health";
import { stepsIn } from "./time";
import { DUMMY_STRIKE } from "./training/dummies";

const [STRAW, , STRIKER] = DUMMY_SPOTS;

/** Somebody in front of a dummy, looking at it from the north. */
function standBy(dummy: { x: number; z: number }, meters: number, power = 0): Fight {
  const fight = new Fight();

  fight.place("ana", { ...placePlayer(pointAhead(dummy, Math.PI, meters)), heading: 0, power });

  return fight;
}

/** Somebody in the open field, with one enemy on its feet to the south. */
function meet(kind: EnemyKind, meters: number, place: GroundPoint = PLACES.stoneCircle): Fight {
  const home = pointAhead(place, 0, meters);
  const fruit = hangEnemy({
    id: "enemy",
    kind,
    phase: 1,
    home,
    perch: { ...home, height: 2 },
    heading: 0,
  });
  const enemy: Enemy = { ...fruit, height: 0, action: { kind: "chase", steps: 0 } };
  const fight = new Fight(1, new Horde([enemy]));

  fight.place("ana", { ...placePlayer(place), heading: 0 });

  return fight;
}

function enemyOf(fight: Fight): Enemy {
  const [enemy] = fight.enemies;

  if (enemy === undefined) {
    throw new Error("The fight has no enemy.");
  }

  return enemy;
}

/** Where the attack that an enemy announces goes. */
function targetOf({ action }: Enemy): GroundPoint {
  if (action.kind !== "windup") {
    throw new Error("The enemy is not about to attack.");
  }

  return action.target;
}

/** Leaves somebody with only this much health. */
function weaken(fight: Fight, health: number): void {
  for (const [id, player] of fight.players) {
    fight.place(id, { ...player, health });
  }
}

function ask(want: Want, more: Partial<Command> = {}): Command {
  return { ...STANDING, ...more, wants: [want] };
}

function run(fight: Fight, seconds: number): MatchEvent[] {
  return Array.from({ length: stepsIn(seconds) }, () => fight.step()).flat();
}

function hitsOf(events: readonly MatchEvent[], strike: string): number[] {
  return events.flatMap((event) =>
    event.kind === "hit" && event.strike === strike ? [event.damage] : [],
  );
}

function kindsOf(events: readonly MatchEvent[]): string[] {
  return events.map(({ kind }) => kind);
}

test("the wind stays with who it caught and hurts many times", () => {
  const fight = standBy(STRAW, 2);

  fight.wish("ana", ask("whirlwind", { target: STRAW }));

  const events = run(fight, WHIRLWIND.releasesAt + WIND.seconds + 0.1);

  expect(hitsOf(events, "whirlwind").length).toBeGreaterThanOrEqual(5);
  expect(fight.called.whirlwinds).toEqual([]);
});

test("asking for the whirlwind again ends the one that is blowing, and not the wait", () => {
  const fight = standBy(STRAW, 2);

  fight.wish("ana", ask("whirlwind", { target: STRAW }));
  run(fight, WHIRLWIND.seconds);

  expect(fight.called.whirlwinds).toHaveLength(1);

  fight.wish("ana", ask("whirlwind", { target: STRAW }));

  expect(hitsOf(run(fight, WIND.seconds - WIND.lastHitAt), "whirlwind")).toEqual([]);
  expect(fight.called.whirlwinds).toEqual([]);
  expect(fight.players.get("ana")?.waits.whirlwind).toBeGreaterThan(0);
});

test("a second press before the wind is born does not waste it", () => {
  const fight = standBy(STRAW, 2);

  fight.wish("ana", ask("whirlwind", { target: STRAW }));
  run(fight, WHIRLWIND.releasesAt - 0.1);
  fight.wish("ana", ask("whirlwind", { target: STRAW }));

  expect(hitsOf(run(fight, WIND.seconds), "whirlwind").length).toBeGreaterThanOrEqual(4);
});

test("nobody ends the wind of somebody else", () => {
  const fight = standBy(STRAW, 2);

  fight.place("bia", placePlayer(PLACES.quarry));
  fight.wish("ana", ask("whirlwind", { target: STRAW }));
  run(fight, WHIRLWIND.seconds);
  fight.wish("bia", ask("whirlwind"));
  run(fight, WIND.seconds - WIND.lastHitAt + 0.1);

  expect(fight.called.whirlwinds.map(({ owner }) => owner)).toEqual(["ana", "bia"]);
});

test("a wind that ends early lets go of who it was carrying", () => {
  const fight = meet("cashew", 2);

  fight.wish("ana", ask("whirlwind", { target: enemyOf(fight) }));
  run(fight, WHIRLWIND.seconds);

  expect(enemyOf(fight).action.kind).toBe("lifted");

  fight.wish("ana", ask("whirlwind"));
  run(fight, 1);

  expect(enemyOf(fight).height).toBe(0);
});

test("the sword of the sky needs all the power, spends it, and is stronger in the middle", () => {
  const poor = standBy(STRAW, 3, SKY_SWORD.damageToFill - 1);
  const rich = standBy(STRAW, 3, SKY_SWORD.damageToFill);
  const command = ask("skySword", { target: STRAW });

  poor.wish("ana", command);
  rich.wish("ana", command);

  expect(kindsOf(run(poor, 1))).toEqual([]);
  expect(hitsOf(run(rich, 1), "skySword")[0]).toBe(FALLING_SWORD.coreDamage);
  expect(rich.players.get("ana")?.power).toBe(0);
});

test("the blows fill the power, and the match tells it once", () => {
  const fight = standBy(STRAW, 2, SKY_SWORD.damageToFill - 8);

  fight.wish("ana", ask("swing"));

  const events = run(fight, 0.3);

  fight.wish("ana", ask("swing"));

  expect(
    kindsOf([...events, ...run(fight, 1)]).filter((kind) => kind === "powerFull"),
  ).toHaveLength(1);
});

test("blows that add up to exactly the needed damage fill the power", () => {
  const combo = SWINGS.reduce((sum, { damage }) => sum + damage, 0);
  const fight = standBy(STRAW, 2, SKY_SWORD.damageToFill - combo);
  const events = SWINGS.flatMap(({ seconds }) => {
    fight.wish("ana", ask("swing", { target: STRAW }));

    return run(fight, seconds + 0.1);
  });

  expect(kindsOf(events)).toContain("powerFull");
  expect(fight.players.get("ana")?.power).toBe(SKY_SWORD.damageToFill);
});

test("the sword of the sky called under the own feet does not turn the body", () => {
  const fight = new Fight();
  const here = pointAhead(STRAW, Math.PI, 3);

  fight.place("ana", { ...placePlayer(here), heading: 2, power: SKY_SWORD.damageToFill });
  fight.wish("ana", ask("skySword", { target: here }));
  fight.step();

  expect(fight.players.get("ana")).toMatchObject({ heading: 2, action: { kind: "skySword" } });
});

test("the dummy that strikes hurts who only stands there", () => {
  expect(kindsOf(run(standBy(STRIKER, 2), 1))).toEqual(["hurt"]);
  expect(kindsOf(run(standBy(STRIKER, 2.8), 1))).toEqual([]);
});

test("the blow of the dummy tells its damage and takes it from who was hit only", () => {
  const fight = standBy(STRIKER, 2);

  fight.place("bia", placePlayer(PLACES.quarry));

  expect(run(fight, 1)).toMatchObject([{ kind: "hurt", who: "ana", damage: DUMMY_STRIKE.damage }]);
  expect(fight.players.get("ana")?.health).toBe(FULL_HEALTH - DUMMY_STRIKE.damage);
  expect(fight.players.get("bia")?.health).toBe(FULL_HEALTH);
});

test("the last blow makes somebody fall once, and the dummy leaves them alone", () => {
  const fight = standBy(STRIKER, 2);

  weaken(fight, 1);

  expect(kindsOf(run(fight, 6))).toEqual(["hurt", "fell"]);
  expect(fight.dummies.every(({ strikeSteps }) => strikeSteps === 0)).toBe(true);
});

test("a dummy that only stands beside somebody makes them fall in the end, even at the ranch", () => {
  expect(kindsOf(run(standBy(STRIKER, 2), 60)).filter((kind) => kind === "fell")).toHaveLength(1);
});

test("who fell rises at the ranch, with full health, only when they ask for it", () => {
  const fight = standBy(STRIKER, 2);

  weaken(fight, 1);
  run(fight, DUMMY_STRIKE.landsAt);
  fight.wish("ana", ask("rise"));

  expect(kindsOf(run(fight, FALL.seconds + 1))).toEqual([]);

  fight.wish("ana", ask("rise"));

  expect(run(fight, 0.5)).toEqual([{ kind: "rose", who: "ana", ...PLACES.ranch }]);
  expect(fight.players.get("ana")).toMatchObject({ health: FULL_HEALTH, action: { kind: "free" } });
});

test("who stands does not go to the ranch by asking to rise", () => {
  const fight = standBy(STRAW, 9);
  const before = fight.players.get("ana");

  fight.wish("ana", ask("rise"));

  expect(run(fight, 0.5)).toEqual([]);
  expect(fight.players.get("ana")).toMatchObject({ x: before?.x, z: before?.z });
});

test("a guard at the right moment answers the dummy instead of being hurt", () => {
  const fight = standBy(STRIKER, 2);
  const events = run(fight, DUMMY_STRIKE.landsAt - 0.1);

  fight.wish("ana", ask("parry", { target: STRIKER }));
  events.push(...run(fight, 1.5));

  expect(events.find(({ kind }) => kind === "deflected")).toMatchObject({ isPerfect: true });
  expect(kindsOf(events)).not.toContain("hurt");
  expect(fight.players.get("ana")?.health).toBe(FULL_HEALTH);
  expect(hitsOf(events, "counter")).toHaveLength(1);
  expect(hitsOf(events, "finish").length).toBeGreaterThan(0);
});

test("a press starts one move only, even when the move is short", () => {
  const fight = standBy(STRAW, 9);

  fight.wish("ana", ask("swing"));

  expect(kindsOf(run(fight, 1)).filter((kind) => kind === "started")).toHaveLength(1);
});

test("a click in the middle of a swing is not lost, and brings the next one", () => {
  const fight = standBy(STRAW, 2);

  fight.wish("ana", ask("swing"));
  run(fight, 0.05);
  fight.wish("ana", ask("swing"));

  expect(hitsOf(run(fight, 1), "swing")).toEqual([SWINGS[0].damage, SWINGS[1].damage]);
});

test("the wind of who left goes on without giving power to anybody", () => {
  const fight = standBy(STRAW, 2);

  fight.wish("ana", ask("whirlwind", { target: STRAW }));
  run(fight, 0.5);
  fight.remove("ana");

  expect(hitsOf(run(fight, 2), "whirlwind").length).toBeGreaterThan(0);
});

test.each([
  ["cashew", "pounce"],
  ["greenNut", "toss"],
] as const)("a %s hurts who stands where its %s lands", (kind, attack) => {
  const damage = damageOf({ kind, phase: 1, party: 2 });
  const { farthest: range, windupSeconds, seconds: flightSeconds } = ATTACKS[attack];
  const fight = meet(kind, range - 0.2);

  fight.place("bia", placePlayer(pointAhead(PLACES.stoneCircle, Math.PI, 4)));

  const events = run(fight, windupSeconds + flightSeconds + 0.2);

  expect(events.filter((event) => event.kind === "hurt")).toMatchObject([{ who: "ana", damage }]);
  expect(fight.players.get("bia")?.health).toBe(FULL_HEALTH);
});

test("who leaves the mark in time is not hurt", () => {
  const { farthest: range, windupSeconds, seconds: flightSeconds } = ATTACKS.pounce;
  const fight = meet("cashew", range - 0.2);

  run(fight, windupSeconds);
  fight.wish("ana", ask("dodge", { walk: { x: 1, z: 0 } }));

  const events = run(fight, flightSeconds + 0.1);

  expect(kindsOf(events)).toContain("blast");
  expect(kindsOf(events)).not.toContain("hurt");
});

test("a guard at the right moment gives an enemy its own blow back", () => {
  const { damage } = ENEMIES.cashew;
  const { farthest: range, windupSeconds, seconds: flightSeconds } = ATTACKS.pounce;
  const fight = meet("cashew", range - 0.2);
  const events = run(fight, windupSeconds + flightSeconds - 0.1);

  fight.wish("ana", ask("parry", { target: enemyOf(fight) }));
  events.push(...run(fight, 0.7));

  expect(events.find(({ kind }) => kind === "deflected")).toMatchObject({ foe: "enemy" });
  expect(kindsOf(events)).not.toContain("hurt");
  expect(hitsOf(events, "counter")).toEqual([COUNTER.damage + damage * COUNTER.returnedShare]);
});

/** How far the body looks from where the enemy is, in radians. */
function turnToEnemy(fight: Fight): number {
  const player = fight.players.get("ana");

  if (player === undefined) {
    throw new Error("Nobody is in the fight.");
  }

  return Math.abs(turnBetween(player.heading, headingTo(player, enemyOf(fight))));
}

test("a guard turns to the nut that comes from behind, wherever the mouse points", () => {
  const { farthest: range, windupSeconds, seconds: flightSeconds } = ATTACKS.toss;
  const fight = meet("greenNut", range - 0.2);
  const north = pointAhead(PLACES.stoneCircle, Math.PI, 5);
  const events = run(fight, windupSeconds + flightSeconds - 0.3);

  fight.wish("ana", ask("parry", { target: north }));
  events.push(...run(fight, 0.1));

  expect(kindsOf(events)).not.toContain("deflected"); // the nut is still in the air
  expect(turnToEnemy(fight)).toBeCloseTo(0);

  events.push(...run(fight, 0.7));

  expect(events.find(({ kind }) => kind === "deflected")).toMatchObject({ foe: "enemy" });
  expect(hitsOf(events, "counter")).toHaveLength(1);
});

test("a guard turns to the dummy that is about to strike from behind", () => {
  const fight = standBy(STRIKER, 2);

  run(fight, DUMMY_STRIKE.landsAt - 0.2);
  fight.wish("ana", ask("parry", { target: pointAhead(STRIKER, Math.PI, 6) }));
  run(fight, 0.1);

  expect(fight.players.get("ana")?.action.kind).toBe("parry");
  expect(fight.players.get("ana")?.heading).toBeCloseTo(0);
});

test("a guard turns to the blow that lands first", () => {
  const { farthest: range, windupSeconds, seconds: flightSeconds } = ATTACKS.toss;
  const near = enemyOf(meet("greenNut", range - 0.2));
  const target = PLACES.stoneCircle;
  const late: Enemy = {
    ...near,
    ...pointAhead(target, Math.PI, 5),
    id: "late",
    action: { kind: "windup", steps: 0, attack: "toss", from: near, target, left: 0 },
  };
  const early: Enemy = {
    ...near,
    action: {
      kind: "windup",
      steps: stepsIn(windupSeconds),
      attack: "toss",
      from: near,
      target,
      left: 0,
    },
  };
  const fight = new Fight(1, new Horde([early, late]));

  fight.place("ana", { ...placePlayer(target), heading: 2 });
  run(fight, flightSeconds - 0.3);
  fight.wish("ana", ask("parry"));
  run(fight, 0.1);

  expect(turnToEnemy(fight)).toBeCloseTo(0);
});

test("a guard obeys the mouse when no blow is about to land on the body", () => {
  const { farthest: range, windupSeconds } = ATTACKS.toss;
  const fight = meet("greenNut", range - 0.2);
  const away = pointAhead(PLACES.stoneCircle, Math.PI, 4);

  run(fight, windupSeconds);
  fight.place("ana", placePlayer(away)); // the nut goes to where she was
  fight.wish("ana", ask("parry", { target: pointAhead(away, Math.PI, 5) }));
  run(fight, 0.1);

  expect(turnToEnemy(fight)).toBeCloseTo(Math.PI);
});

test("the swords defeat an enemy, and the match tells it once, after the last hit", () => {
  const fight = meet("greenNut", 1.6);
  const events: MatchEvent[] = [];

  for (let press = 0; press < 20; press += 1) {
    fight.wish("ana", ask("swing", { target: enemyOf(fight) }));
    events.push(...run(fight, 0.25));
  }

  const ends = events.filter((event) => event.kind === "defeated");
  const place = events.findIndex((event) => event.kind === "defeated");

  expect(ends).toMatchObject([{ who: "ana", foe: "enemy", enemy: "greenNut" }]);
  expect(events[place - 1]?.kind).toBe("hit");
});

test("no enemy goes after who is at the ranch or on the ground", () => {
  const home = meet("cashew", 2, PLACES.ranch);
  const fallen = meet("cashew", 2);

  weaken(fallen, 1);
  run(fallen, 3);

  expect(run(home, 3)).toEqual([]);
  expect(fallen.players.get("ana")?.action.kind).toBe("fallen");
  expect(run(fallen, 3)).toEqual([]);
});

test("the wind stays with a mini boss, which it hurts many times and never lifts", () => {
  const fight = meet("stoneCashew", 3);

  fight.wish("ana", ask("whirlwind", { target: enemyOf(fight) }));

  const actions = new Set<string>();
  const events = Array.from({ length: stepsIn(0.9) }, () => {
    actions.add(enemyOf(fight).action.kind);

    return fight.step();
  }).flat();

  events.push(...run(fight, 2.4));

  expect(actions).not.toContain("lifted");
  expect(hitsOf(events, "whirlwind").length).toBeGreaterThanOrEqual(4);
});

/** Somebody between enemies of the same kind with almost no health, and one blow that ends them all. */
function defeat(kind: EnemyKind, count = 1): Fight {
  const enemy = enemyOf(meet(kind, 2));
  const enemies = Array.from({ length: count }, (_, index) => ({
    ...enemy,
    id: `enemy-${index}`,
    health: 1,
  }));
  const fight = new Fight(1, new Horde(enemies));

  fight.place("ana", { ...placePlayer(PLACES.stoneCircle), heading: 0 });
  fight.wish("ana", ask("swing", { target: enemy }));
  run(fight, 1);

  expect(fight.enemies.map(({ health }) => health)).toEqual(enemies.map(() => 0));

  return fight;
}

test("the match keeps which mini boss was defeated, even after who did it leaves", () => {
  const fight = defeat("queenNut");

  fight.remove("ana");
  run(fight, 1);

  expect(fight.progress.defeatedBosses).toEqual(["queenNut"]);
});

test("the same mini boss defeated twice counts once", () => {
  expect(defeat("queenNut", 2).progress.defeatedBosses).toEqual(["queenNut"]);
});

test("the cashews of the trees are not a goal of the match", () => {
  expect(defeat("cashew").progress.defeatedBosses).toEqual([]);
});

test("the defeat of the king counts too", () => {
  expect(defeat("kingCashew").progress.defeatedBosses).toEqual(["kingCashew"]);
});

test("the king comes only after the last of the four mini bosses", () => {
  const enemy = { ...enemyOf(meet("queenNut", 2)), health: 1 };
  const fight = new Fight(1, new Horde([enemy, hideLastBoss(1)]));

  fight.progress.defeatedBosses = ROSTERS[1].minis.filter((kind) => kind !== "queenNut");
  fight.place("ana", { ...placePlayer(PLACES.stoneCircle), heading: 0 });

  expect(fight.enemies.at(-1)?.action.kind).toBe("gone");

  fight.wish("ana", ask("swing", { target: enemy }));
  run(fight, 1);

  expect(fight.progress.defeatedBosses).toHaveLength(ROSTERS[1].minis.length);
  expect(fight.enemies.at(-1)?.action.kind).not.toBe("gone");
});

test("a boss aims ahead of who runs, and right at who stands still", () => {
  const targetAfter = (command: Command): number => {
    const fight = meet("queenNut", 7);

    fight.wish("ana", command);
    run(fight, 0.6);

    return targetOf(enemyOf(fight)).x - Number(fight.players.get("ana")?.x);
  };

  expect(targetAfter(STANDING)).toBeCloseTo(0);
  expect(targetAfter({ ...STANDING, walk: { x: 1, z: 0 } })).toBeGreaterThan(1);
});
