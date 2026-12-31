import { describe, expect, test } from "bun:test";

import type { Enemy } from "../../enemies/enemy";
import type { Fight } from "../../fight";
import type { MatchEvent } from "../../match-event";
import { FULL_HEALTH, placePlayer } from "../../players/player";
import { hurtPlayer } from "../../players/vitals/health";
import { HERE, hitsOf, playerOf, press, run } from "../eclipse/test-mage";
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
  test("gives back by itself what an enemy throws, with twice the damage", () => {
    const bare = meetNiri([thrower(HERE)]);

    run(bare, 1);

    const damage = FULL_HEALTH - playerOf(bare).health;
    const fight = meetNiri([thrower(HERE)]);
    const events = guard(fight);

    expect(damage).toBeGreaterThan(0);
    expect(caughtIn(events)).toHaveLength(1);
    expect(playerOf(fight).health).toBe(FULL_HEALTH);
    expect(hitsOf(events, "mirrorBolt")).toMatchObject([{ foe: "enemy-0", damage: damage * 2 }]);
  });

  test("gives back the blow of who is close too", () => {
    const from = { x: HERE.x, z: HERE.z + 2 };
    const target = { x: HERE.x, z: HERE.z - 4 };
    const fight = meetNiri([
      cashewAt(from.x, from.z, {
        action: { kind: "attack", attack: "shieldBash", steps: 0, from, target, left: 0 },
      }),
    ]);
    const events = guard(fight);

    expect(playerOf(fight).health).toBe(FULL_HEALTH);
    expect(hitsOf(events, "mirrorBolt")).toHaveLength(1);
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

  test("lasts 3 seconds", () => {
    const fight = meetNiri([]);

    guard(fight);
    expect(playerOf(fight).mirror).not.toBeNull();
    run(fight, ARCANE_MIRROR.lastsFor);
    expect(playerOf(fight).mirror).toBeNull();
  });
});
