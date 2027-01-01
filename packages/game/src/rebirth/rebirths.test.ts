import { describe, expect, test } from "bun:test";

import { ROSTERS } from "../enemies/bosses";
import { fullHealthOf } from "../enemies/enemy";
import { growEnemies, Horde } from "../enemies/horde";
import { ENEMIES } from "../enemies/traits";
import type { Fight } from "../fight";
import { metersBetween } from "../geometry/shapes";
import { isHome } from "../map/lands/lands";
import { PLACES } from "../map/places";
import { PHASE_LOST_SECONDS, PHASE_REST_SECONDS, PHASES } from "../phase";
import { placePlayer } from "../players/player";
import { RUN_METERS_PER_SECOND } from "../players/step-player";
import { drinkCajuina } from "../players/vitals/cajuina";
import { hurtPlayer } from "../players/vitals/health";
import { healPlayer } from "../players/vitals/hearts";
import { HAUL } from "./haul";
import { hearthOf, REBIRTH } from "./hearth";
import { beCarried, fall, gather, isInBed, playerOf, run, send, whoRose } from "./rebirth-sample";

test("alone, the cats take who fell, who stands at once, up to three times", () => {
  const fight = gather(["ana"]);

  for (const health of [90, 80, 70]) {
    send(fight, "ana", PLACES.bandstand);
    fall(fight, "ana");
    expect(whoRose(run(fight, HAUL.laysAt))).toEqual([]);
    expect(whoRose(run(fight, 0.1))).toEqual(["ana"]);
    expect(playerOf(fight, "ana")).toMatchObject({ health, action: { kind: "free" } });
    expect(isHome(playerOf(fight, "ana"))).toBe(true);
    run(fight, 1);
  }

  send(fight, "ana", PLACES.bandstand);
  expect(whoRose(beCarried(fight))).toEqual([]);
});

test("nothing hurts who has just come back, for a moment", () => {
  const fight = gather(["ana"]);

  fall(fight, "ana");
  run(fight, HAUL.laysAt + 0.1);

  const born = playerOf(fight, "ana");

  expect(hurtPlayer(born, 50)).toBe(born);
  run(fight, REBIRTH.safeSeconds + 0.1);
  expect(hurtPlayer(playerOf(fight, "ana"), 50).health).toBeLessThan(90);
});

test("no cure gives back the health that a rebirth took", () => {
  const born = placePlayer(PLACES.ranch, { rebirths: 2, drinks: 1 });

  expect(born.health).toBe(80);
  expect(healPlayer({ ...born, health: 70 }, 25).health).toBe(80);
  expect(drinkCajuina({ ...born, health: 70 }).health).toBe(80);
  expect(drinkCajuina(born)).toBe(born);
});

test("a phase starts again after everybody falls, also with rebirths left, and not before", () => {
  const fight = gather(["ana", "bia"], new Horde(growEnemies(1)));

  fight.progress.defeatedBosses = ["queenNut"];
  fall(fight, "ana");
  run(fight, PHASE_LOST_SECONDS + 1);
  expect(fight.readSurroundings().hope.isLost).toBe(false);

  fall(fight, "bia");
  run(fight, PHASE_LOST_SECONDS - 0.1);
  expect(fight.readSurroundings().hope).toMatchObject({ isLost: true, losses: 0 });

  run(fight, 0.2);
  expect(fight.readSurroundings()).toMatchObject({
    phase: 1,
    defeatedBosses: [],
    hope: { rebirthsLeft: 3, isLost: false, losses: 1 },
  });

  for (const player of fight.players.values()) {
    expect(player).toMatchObject({ health: 100, rebirths: 0, action: { kind: "free" } });
    expect(isHome(player)).toBe(true);
  }
});

test("a lost phase stays lost when a friend leaves before it starts again", () => {
  const fight = gather(["ana", "bia"]);

  fall(fight, "ana");
  fall(fight, "bia");
  run(fight, 1);
  fight.remove("bia");

  run(fight, PHASE_LOST_SECONDS - 1.1);
  expect(playerOf(fight, "ana").action.kind).toBe("fallen");

  run(fight, 0.2);
  expect(fight.readSurroundings().hope).toMatchObject({ isLost: false, losses: 1 });
});

test("alone, a phase is lost only after the last rebirth", () => {
  const fight = gather(["ana"]);

  for (const _ of [1, 2, 3]) {
    beCarried(fight);
    expect(fight.readSurroundings().hope).toMatchObject({ isLost: false, losses: 0 });
  }

  fall(fight, "ana");
  run(fight, PHASE_LOST_SECONDS + 0.1);
  expect(fight.readSurroundings().hope.losses).toBe(1);
  expect(playerOf(fight, "ana").health).toBe(100);
});

test("a lost phase takes the coins and the blessings of the phase, and leaves the ones from before", () => {
  const fight = gather(["ana"], new Horde([]));
  const bossesOfOne = [...ROSTERS[1].minis, ROSTERS[1].last];

  fight.place("ana", {
    ...playerOf(fight, "ana"),
    gifts: { taken: ["fury"], offer: [], owed: 0 },
  });
  fight.progress.defeatedBosses = bossesOfOne;
  run(fight, PHASE_REST_SECONDS + 0.1);
  expect(fight.progress.phase).toBe(2);

  fight.place("ana", {
    ...playerOf(fight, "ana"),
    gifts: { taken: ["fury", "haste"], offer: ["bark"], owed: 1 },
    purse: 70,
    rebirths: 3,
    power: 9,
  });

  for (const _ of [1, 2, 3]) {
    beCarried(fight);
  }

  fall(fight, "ana");

  const events = run(fight, PHASE_LOST_SECONDS + 0.1);

  expect(fight.progress.phase).toBe(2);
  expect(events.map(({ kind }) => kind)).not.toContain("paid");
  expect(playerOf(fight, "ana")).toMatchObject({
    gifts: { taken: ["fury"], offer: [], owed: 0 },
    purse: 0,
    power: 0,
  });
});

test("no phase is lost after its last boss fell", () => {
  const fight = gather(["ana", "bia"]);

  fight.progress.defeatedBosses = [ROSTERS[1].last];
  fall(fight, "ana");
  fall(fight, "bia");
  run(fight, PHASE_REST_SECONDS + 0.1);

  expect(fight.progress.phase).toBe(2);
  expect(playerOf(fight, "ana").health).toBe(100);
});

test("a new phase gives back the rebirths and the health of everybody", () => {
  const fight = gather(["ana"]);

  beCarried(fight);
  fight.progress.defeatedBosses = [ROSTERS[1].last];
  run(fight, PHASE_REST_SECONDS + 0.1);

  expect(fight.readSurroundings()).toMatchObject({ phase: 2, hope: { rebirthsLeft: 3 } });
  expect(playerOf(fight, "ana")).toMatchObject({ health: 100, rebirths: 0 });
});

test("the coins wait in the purse until the last boss of the phase falls", () => {
  const fight = gather(["ana", "bia"]);

  fight.place("ana", { ...playerOf(fight, "ana"), purse: 30 });
  fall(fight, "bia");
  fight.place("bia", { ...playerOf(fight, "bia"), purse: 12 });
  expect(run(fight, 1)).toEqual([]);

  fight.progress.defeatedBosses = [ROSTERS[1].last];

  expect(run(fight, 1)).toEqual([
    { kind: "paid", who: "ana", coins: 30 },
    { kind: "paid", who: "bia", coins: 12 },
  ]);
  expect(playerOf(fight, "ana").purse).toBe(0);
});

describe("a wounded boss that nobody fights", () => {
  function leaveBoss(isAnaDown: boolean): { fight: Fight; readShare: () => number } {
    const [stone] = growEnemies(1).filter(({ kind }) => kind === "stoneCashew");

    if (stone === undefined) {
      throw new Error("The first phase has no Stone Cashew.");
    }

    const fight = gather(["ana", "bia"], new Horde([{ ...stone, health: 100 }]));

    if (isAnaDown) {
      fall(fight, "ana");
    }

    return {
      fight,
      readShare() {
        const [boss] = fight.enemies;

        return boss === undefined ? 0 : boss.health / fullHealthOf(boss);
      },
    };
  }

  test("heals while everybody stands", () => {
    const { fight, readShare } = leaveBoss(false);
    const before = readShare();

    run(fight, 2);
    expect(readShare()).toBeGreaterThan(before);
  });

  test("does not heal while somebody waits to be born again, nor while they run back to it", () => {
    const { fight, readShare } = leaveBoss(true);
    const before = readShare();

    run(fight, HAUL.seconds);
    expect(isInBed(fight, "ana")).toBe(true);
    send(fight, "bia", playerOf(fight, "ana"));
    expect(whoRose(run(fight, REBIRTH.vigilSeconds + 0.1))).toEqual(["ana"]);

    run(fight, REBIRTH.truceSeconds - 0.2);
    expect(readShare()).toBeCloseTo(before, 5);
    expect(fight.readSurroundings().hope.canBossesHeal).toBe(false);

    run(fight, 1);
    expect(readShare()).toBeGreaterThan(before);
    expect(fight.readSurroundings().hope.canBossesHeal).toBe(true);
  });

  test("waits for who plays alone too, while the cats carry them and they run back", () => {
    const { fight, readShare } = leaveBoss(true);
    const before = readShare();

    fight.remove("bia");
    expect(whoRose(run(fight, HAUL.laysAt + 0.1))).toEqual(["ana"]);

    run(fight, REBIRTH.truceSeconds - 0.2);
    expect(readShare()).toBeCloseTo(before, 5);
  });
});

test.each(PHASES)(
  "in the phase %d the wounds of a boss wait for who runs from the campfire",
  (phase) => {
    const farthest = Math.max(
      ...growEnemies(phase)
        .filter(({ kind }) => ENEMIES[kind].isBoss)
        .map(({ home }) => metersBetween(hearthOf(phase), home)),
    );

    expect(REBIRTH.truceSeconds).toBeGreaterThan(farthest / RUN_METERS_PER_SECOND);
  },
);
