import { describe, expect, test } from "bun:test";

import type { Enemy } from "../../enemies/enemy";
import type { Fight } from "../../fight";
import type { MatchEvent } from "../../match-event";
import { FULL_HEALTH, placePlayer } from "../../players/player";
import { hurtPlayer } from "../../players/vitals/health";
import { enemyOf, HERE, hitsOf, playerOf, press, run } from "../eclipse/test-mage";
import { ARCANE_MIRROR } from "./gravity-skills";
import { cashewAt, meetNiri } from "./test-niri";

/** Somebody who has just thrown something at a place. */
function thrower(target: { x: number; z: number }, id = "enemy-0"): Enemy {
  const from = { x: HERE.x, z: HERE.z + 6 };

  return {
    ...cashewAt(from.x, from.z, {}, id),
    kind: "greenNut",
    action: { kind: "attack", attack: "toss", steps: 0, from, target, left: 0 },
  };
}

function caughtIn(events: readonly MatchEvent[]): MatchEvent[] {
  return events.filter(({ kind }) => kind === "caught");
}

function guard(fight: Fight): MatchEvent[] {
  return press(fight, "parry", 1);
}

describe("the arcane mirror", () => {
  test("catches what an enemy throws, and gives it back with twice the damage", () => {
    const fight = meetNiri([thrower(HERE)]);

    expect(caughtIn(guard(fight))).toHaveLength(1);
    expect(playerOf(fight).health).toBe(FULL_HEALTH);

    const damage = Number(playerOf(fight).mirror?.caught[0]);

    expect(damage).toBeGreaterThan(0);

    const back = press(fight, "parry", 0.6, { target: enemyOf(fight) });

    expect(hitsOf(back, "mirrorBolt")).toMatchObject([{ foe: "enemy-0", damage: damage * 2 }]);
    expect(playerOf(fight).mirror).toBeNull();
  });

  test("without it the same throw hurts", () => {
    const fight = meetNiri([thrower(HERE)]);

    run(fight, 1);
    expect(playerOf(fight).health).toBeLessThan(FULL_HEALTH);
  });

  test("keeps safe a friend who is behind it", () => {
    const friend = { x: HERE.x + 1.5, z: HERE.z };
    const fight = meetNiri([thrower(friend)]);

    fight.place("bia", placePlayer(friend));
    expect(caughtIn(guard(fight))).toHaveLength(1);
    expect(fight.players.get("bia")?.health).toBe(FULL_HEALTH);
  });

  test("breaks when he falls, and no longer keeps anybody safe", () => {
    const fight = meetNiri([]);

    guard(fight);
    fight.place("ana", hurtPlayer({ ...playerOf(fight), safeSteps: 0 }, FULL_HEALTH));

    expect(playerOf(fight).action.kind).toBe("fallen");
    expect(playerOf(fight).mirror).toBeNull();
  });

  test("lasts 3 seconds, and the second press waits for something to give back", () => {
    const fight = meetNiri([]);

    guard(fight);
    press(fight, "parry", 0.5);
    expect(playerOf(fight).action.kind).toBe("free");
    expect(playerOf(fight).mirror).not.toBeNull();
    run(fight, ARCANE_MIRROR.lastsFor);
    expect(playerOf(fight).mirror).toBeNull();
  });
});
