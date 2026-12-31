import { describe, expect, test } from "bun:test";

import { isInShape } from "../enemies/attacks/shape";
import { BOSSES } from "../enemies/bosses";
import { type Enemy, fullHealthOf } from "../enemies/enemy";
import { Horde } from "../enemies/horde";
import { Fight } from "../fight";
import { type GroundPoint, metersBetween, pointAhead } from "../geometry/shapes";
import { HEART } from "../map/lands/heart/heart";
import type { MatchEvent } from "../match-event";
import { BODY_RADIUS } from "../movement/body";
import { PHASE_LOST_SECONDS, PHASE_REST_SECONDS } from "../phase";
import { STANDING } from "../players/command";
import { hearthOf } from "../rebirth/hearth";
import { fall, HERO, playerOf, run, send, whoRose } from "../rebirth/rebirth-sample";
import { stepsIn } from "../time";
import { countChestnuts } from "./chestnuts";
import { countFitted, FINALE, FINALE_ALTAR, type FinaleStage } from "./finale";

const LAST = 6;
const FITTING_SECONDS = FINALE.fitSeconds * 5 + FINALE.litSeconds;

/** The last phase, with everybody beside the fire. */
function enterHeart(...names: readonly string[]): Fight {
  const fight = new Fight(LAST);

  for (const name of names) {
    fight.enter(name, "ranch", HERO);
  }

  return fight;
}

function stageOf(fight: Fight): FinaleStage | undefined {
  return fight.readSurroundings().finale?.stage;
}

function fittedOf(fight: Fight): number | null {
  const { finale } = fight.readSurroundings();

  return finale === null ? null : countFitted(finale);
}

function bossOf(fight: Fight): Enemy {
  const boss = fight.enemies.find(({ kind }) => kind === "cajuBravo");

  if (boss === undefined) {
    throw new Error("Nobody lives in the wall.");
  }

  return boss;
}

/** Up to the first moment of the fight. */
function wakeUp(...names: readonly string[]): Fight {
  const fight = enterHeart(...names);

  send(fight, names[0] ?? "", FINALE_ALTAR);
  run(fight, FITTING_SECONDS + FINALE.wakingSeconds + 0.1);

  return fight;
}

function defeat(fight: Fight): void {
  fight.progress.defeatedBosses = BOSSES;
}

describe("the chestnuts", () => {
  test("come one from each big boss, and stay when a phase starts again", () => {
    const held = ([1, 2, 3, 4, 5, 6] as const).map((phase) =>
      countChestnuts({ phase, defeatedBosses: [] }),
    );

    expect(held).toEqual([0, 1, 2, 3, 4, 5]);
    expect(countChestnuts({ phase: 2, defeatedBosses: ["queenNut"] })).toBe(1);
    expect(countChestnuts({ phase: 2, defeatedBosses: ["kingCashew"] })).toBe(2);
    expect(countChestnuts({ phase: 5, defeatedBosses: ["fireSerpent"] })).toBe(5);
    expect(countChestnuts({ phase: 6, defeatedBosses: ["cajuBravo"] })).toBe(5);
  });

  test("wait for somebody at the altar, and then go in one by one without a press", () => {
    const fight = enterHeart("ana");

    run(fight, 5);
    expect(fight.readSurroundings().finale).toEqual({ stage: "altar", steps: 0 });

    send(fight, "ana", FINALE_ALTAR);

    const fitted = [0.2, 1, 1.1, 1.1, 1.1, 1.1].map((seconds) => {
      run(fight, seconds);

      return fittedOf(fight);
    });

    expect(fitted).toEqual([0, 1, 2, 3, 4, 5]);
  });

  test("are no longer needed after somebody started them", () => {
    const fight = enterHeart("ana");

    send(fight, "ana", FINALE_ALTAR);
    run(fight, 0.1);
    send(fight, "ana", hearthOf(LAST));
    run(fight, FITTING_SECONDS);

    expect(stageOf(fight)).toBe("waking");
  });
});

test("the other phases have no altar of chestnuts", () => {
  expect(new Fight(5, new Horde([])).readSurroundings().finale).toBeNull();
});

test("the fifth boss takes everybody to the heart of the tree, and not to the results", () => {
  const fight = new Fight(5, new Horde([]));

  fight.enter("ana", "ranch", HERO);
  defeat(fight);
  run(fight, PHASE_REST_SECONDS + 0.1);

  expect(fight.progress.phase).toBe(LAST);
  expect(fight.results).toBeNull();
  expect(metersBetween(playerOf(fight, "ana"), HEART.middle)).toBeLessThan(HEART.walkRadius);
});

describe("he wakes up", () => {
  test("in front of everybody, and nobody is hurt or hurts him before it is over", () => {
    const fight = enterHeart("ana");

    send(fight, "ana", FINALE_ALTAR);
    run(fight, FITTING_SECONDS + 1);

    const { id, health } = bossOf(fight);

    expect(stageOf(fight)).toBe("waking");
    expect(bossOf(fight).action.kind).toBe("rising");
    expect(fight.readSurroundings().enemies).toHaveLength(1);

    const events = run(fight, FINALE.wakingSeconds - 1.2);

    expect(events.filter(({ kind }) => ["blast", "hurt"].includes(kind))).toEqual([]);
    expect(bossOf(fight)).toMatchObject({ id, health, action: { kind: "rising" } });

    run(fight, 0.5);
    expect(stageOf(fight)).toBe("fight");
    expect(bossOf(fight).action.kind).not.toBe("rising");
  });

  test("and never leaves his place, wherever people are", () => {
    const fight = wakeUp("ana");
    const { x, z } = bossOf(fight);

    for (const heading of [0, 1.5, -1.5]) {
      send(fight, "ana", pointAhead(HEART.middle, heading, HEART.walkRadius - 1));
      fight.place("ana", { ...playerOf(fight, "ana"), safeSteps: 60 * 60 });
      run(fight, 6);
      expect(bossOf(fight)).toMatchObject({ x, z, height: 0 });
    }
  });
});

describe("who falls", () => {
  test("stands again by the fire, at the edge that is far from him", () => {
    const fight = wakeUp("ana", "bia");

    fall(fight, "ana");
    send(fight, "bia", hearthOf(LAST));
    fight.place("bia", { ...playerOf(fight, "bia"), safeSteps: 60 * 60 });

    expect(whoRose(run(fight, 9.2))).toEqual(["ana"]);
    expect(metersBetween(hearthOf(LAST), bossOf(fight).home)).toBeGreaterThan(20);
  });

  test("starts only this fight again, with the chestnuts in their places", () => {
    const fight = wakeUp("ana", "bia");

    fall(fight, "ana");
    fall(fight, "bia");
    run(fight, PHASE_LOST_SECONDS + 0.1);

    const { phase, finale, defeatedBosses } = fight.readSurroundings();

    expect(phase).toBe(LAST);
    expect(finale?.stage).toBe("waking");
    expect(fittedOf(fight)).toBe(5);
    expect(countChestnuts({ phase, defeatedBosses })).toBe(5);
    expect(bossOf(fight)).toMatchObject({ action: { kind: "rising" }, part: 1 });
    expect(bossOf(fight).health).toBe(fullHealthOf(bossOf(fight)));
  });
});

function standNear(fight: Fight, name: string, spot: GroundPoint): MatchEvent[] {
  send(fight, name, spot);

  return run(fight, FINALE.shrinkSeconds + 0.1);
}

function isUnderBlow(fight: Fight, name: string, events: readonly MatchEvent[]): boolean {
  return events.some(
    (event) => event.kind === "blast" && isInShape(event.shape, playerOf(fight, name)),
  );
}

describe("the end", () => {
  test("comes when somebody plants the seed on the altar, and only then the match is won", () => {
    const fight = wakeUp("ana");

    defeat(fight);
    run(fight, 0.1);
    standNear(fight, "ana", hearthOf(LAST));
    expect(stageOf(fight)).toBe("seed");

    send(fight, "ana", FINALE_ALTAR);
    run(fight, 0.1);
    expect(stageOf(fight)).toBe("bloom");
    expect(fight.results).toBeNull();

    run(fight, FINALE.bloomSeconds + 0.1);
    expect(fight.results?.has("ana")).toBe(true);
  });

  test("does not wait forever for the seed", () => {
    const fight = wakeUp("ana");

    defeat(fight);
    run(fight, FINALE.seedSeconds + 0.1);

    expect(stageOf(fight)).toBe("bloom");
  });
});

describe("the fall of the last boss", () => {
  test("brings back who was on the ground, without asking for a rebirth", () => {
    const fight = wakeUp("ana", "bia");

    fall(fight, "bia");
    defeat(fight);

    expect(whoRose(run(fight, 0.1))).toEqual(["bia"]);
    expect(playerOf(fight, "bia")).toMatchObject({ rebirths: 0, action: { kind: "free" } });
  });

  test("takes who stood up out of the hands of the cats", () => {
    const fight = wakeUp("ana", "bia");

    send(fight, "bia", { x: hearthOf(LAST).x + 2, z: hearthOf(LAST).z - 12 });
    fall(fight, "bia");
    run(fight, 1);
    expect(fight.readSurroundings().hope.haul?.who).toBe("bia");

    defeat(fight);
    run(fight, 0.1);
    expect(fight.readSurroundings().hope.haul).toBeNull();
  });

  test("lets no blow that was on its way put anybody on the ground", () => {
    const fight = wakeUp("ana", "bia");

    for (const name of ["ana", "bia"]) {
      fight.place(name, { ...playerOf(fight, name), safeSteps: stepsIn(600) });
    }

    // She sees the match a little in the past, so what has just landed hurts her only later.
    fight.wish("bia", STANDING, 12);

    while (!isUnderBlow(fight, "bia", fight.step())) {
      fight.wish("bia", STANDING, 12);
    }

    fight.players.set("bia", { ...playerOf(fight, "bia"), health: 1, safeSteps: 0 });
    defeat(fight);
    run(fight, 1);

    expect(playerOf(fight, "bia").action.kind).toBe("free");
  });

  test("leaves nobody inside the tree that grows", () => {
    const fight = wakeUp("ana");

    defeat(fight);
    run(fight, 0.1);
    standNear(fight, "ana", FINALE_ALTAR);
    send(fight, "ana", pointAhead(FINALE_ALTAR, 1, 0.1));
    run(fight, 1);

    expect(metersBetween(playerOf(fight, "ana"), FINALE_ALTAR)).toBeGreaterThanOrEqual(
      FINALE.trunkRadius + BODY_RADIUS - 0.01,
    );
  });
});
