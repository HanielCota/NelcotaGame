import { describe, expect, test } from "bun:test";

import type { Fight } from "../../fight";
import type { GroundPoint } from "../../geometry/shapes";
import { landOf } from "../../map/lands/lands";
import type { MatchEvent } from "../../match-event";
import { hasFloor } from "../../movement/floor";
import type { Player } from "../../players/player";
import { STEP_SECONDS, stepsIn } from "../../time";
import { HERE, hitsOf, playerOf, run } from "../eclipse/test-mage";
import type { LandedBlow } from "../received/late-blows";
import { takeBlow } from "../received/take-blow";
import { butterfliesBetween } from "./paper-body";
import { cashewAt, FULL, keep, meetNiri, SOUTH } from "./test-angel";

const WINGS = { isSprinting: true } as const;

function blowOf(damage: number): Omit<LandedBlow, "reaches"> {
  return { foe: cashewAt(SOUTH.x, SOUTH.z), damage, ailment: "poisoned", thrownTo: null };
}

function hurt(player: Player, damage: number, events: MatchEvent[] = []): Player {
  return takeBlow("ana", { ...player, safeSteps: 0 }, blowOf(damage), events);
}

function change(fight: Fight, more: Partial<Player>): void {
  fight.players.set("ana", { ...playerOf(fight), ...more });
}

/** Flies from this place to each side, until one of them has only water under him. */
function fliesOverWater(fight: Fight, from: GroundPoint): boolean {
  const ways = [
    { x: -1, z: 0 },
    { x: 1, z: 0 },
    { x: 0, z: 1 },
    { x: 0, z: -1 },
  ];

  return ways.some((walk) => {
    change(fight, { ...from, stamina: 120 });

    return Array.from({ length: stepsIn(1.6) }).some(() => {
      keep(fight, STEP_SECONDS, { ...WINGS, walk });

      return !hasFloor(playerOf(fight));
    });
  });
}

describe("the wings", () => {
  test("go faster than a sprint, and spend stamina until it is over", () => {
    const fight = meetNiri([]);

    keep(fight, 1, { ...WINGS, walk: { x: 0, z: 1 } });

    expect(playerOf(fight).speed).toBeGreaterThan(9.5);
    expect(playerOf(fight).stamina).toBeCloseTo(120 - 24, 0);

    keep(fight, 4.2, { ...WINGS, walk: { x: 0, z: 0 } });

    expect(playerOf(fight)).toMatchObject({ stamina: 0, paper: { flight: "grounded" } });
  });

  test("stay open while he throws his stars", () => {
    const fight = meetNiri([cashewAt(SOUTH.x, SOUTH.z)]);

    keep(fight, 0.3, { ...WINGS, walk: { x: 1, z: 0 } });

    const events = keep(fight, 0.6, {
      ...WINGS,
      walk: { x: 1, z: 0 },
      wants: ["swing"],
      target: SOUTH,
    });

    expect(playerOf(fight).paper?.flight).toBe("flying");
    expect(playerOf(fight).x).toBeGreaterThan(HERE.x + 6);
    expect(hitsOf(events, "paperStar").length).toBeGreaterThan(0);
  });

  test("go over the water, and bring him back to the last floor when they close", () => {
    const { lagoon } = landOf(1).places;
    const fight = meetNiri([], { ...lagoon });

    expect(fliesOverWater(fight, lagoon)).toBeTrue();

    keep(fight, 3, {});

    expect(hasFloor(playerOf(fight))).toBeTrue();
    expect(playerOf(fight).paper?.flight).toBe("grounded");
  });

  test("spend nothing over his own ocean", () => {
    const fight = meetNiri([], FULL);

    keep(fight, 4, { ...WINGS, wants: ["skySword"], target: SOUTH });

    expect(playerOf(fight)).toMatchObject({ stamina: 120, paper: { flight: "flying" } });
  });
});

describe("the body of paper", () => {
  test("frees three butterflies for each tenth of his health, even from many small blows", () => {
    const whole = playerOf(meetNiri([]));
    const [first, second] = [hurt(whole, 6), hurt(hurt(whole, 6), 6)];

    expect(butterfliesBetween(whole, first)).toBe(0);
    expect(butterfliesBetween(first, second)).toBe(3);
    expect(butterfliesBetween(whole, hurt(whole, 35))).toBe(9);
  });

  test("sends them to who is closest, and each one hurts 12", () => {
    const fight = meetNiri([cashewAt(SOUTH.x, SOUTH.z)]);

    fight.called.shed("ana", HERE, 3, fight.enemies);

    expect(hitsOf(run(fight, 1.5), "origamiBurst").map(({ damage }) => damage)).toEqual([
      12, 12, 12,
    ]);
  });

  test("dissolves instead of falling, and comes back with 35 of health", () => {
    const events: MatchEvent[] = [];
    const fight = meetNiri([]);

    fight.players.set("ana", hurt(playerOf(fight), 400, events));

    expect(events.map(({ kind }) => kind)).toEqual(["hurt"]);
    expect(playerOf(fight)).toMatchObject({ action: { kind: "paperSwarm" }, ailment: null });

    keep(fight, 2.9, { walk: { x: 0, z: 1 } });

    expect(playerOf(fight).safeSteps).toBeGreaterThan(0);
    expect(playerOf(fight).z).toBeGreaterThan(HERE.z + 10);

    run(fight, 0.3);

    expect(playerOf(fight)).toMatchObject({ health: 35, action: { kind: "free" }, safeSteps: 0 });
  });

  test("falls when it had no time to fold again", () => {
    const fight = meetNiri([]);

    fight.players.set("ana", hurt(playerOf(fight), 400));
    run(fight, 60);

    const events: MatchEvent[] = [];

    expect(hurt(playerOf(fight), 400, events).action.kind).toBe("fallen");
    expect(events.map(({ kind }) => kind)).toEqual(["hurt", "fell"]);
  });
});
