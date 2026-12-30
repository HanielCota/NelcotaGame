import { describe, expect, test } from "bun:test";

import { Fight } from "../../fight";
import type { MatchEvent } from "../../match-event";
import { stepsIn } from "../../time";
import { STANDING } from "../command";
import { FULL_HEALTH, placePlayer, type Player } from "../player";
import { CAJUINA, drinkCajuina } from "./cajuina";

const HERE = { x: 0, z: -38 };

function wounded(change: Partial<Player> = {}): Player {
  return { ...placePlayer(HERE, { drinks: 2 }), health: 30, ...change };
}

/** Somebody who asks for a drink in every step of these seconds. */
function drinkFor(fight: Fight, seconds: number): MatchEvent[] {
  return Array.from({ length: stepsIn(seconds) }, () => {
    fight.wish("ana", { ...STANDING, wants: ["drink"] });

    return fight.step();
  })
    .flat()
    .filter(({ kind }) => kind === "drank");
}

describe("a cajuina", () => {
  test("heals, leaves the bag and makes the next one wait", () => {
    const player = drinkCajuina(wounded());

    expect(player).toMatchObject({ drinks: 1, health: 30 + CAJUINA.heals });
    expect(player.waits.drink).toBe(stepsIn(CAJUINA.waitSeconds));
    expect(drinkCajuina({ ...player, health: 10 }).drinks).toBe(1);
  });

  test("never heals more than the full health", () => {
    expect(drinkCajuina(wounded({ health: FULL_HEALTH - 1 })).health).toBe(FULL_HEALTH);
  });

  test.each([
    ["there is none", wounded({ drinks: 0 })],
    ["nothing hurts", wounded({ health: FULL_HEALTH })],
    ["the person fell", wounded({ health: 0, action: { kind: "fallen", steps: 5 } })],
  ])("stays closed when %s", (_, player) => {
    expect(drinkCajuina(player)).toBe(player);
  });

  test("is drunk once in the fight, however long the key is held", () => {
    const fight = new Fight();

    fight.place("ana", wounded());

    expect(drinkFor(fight, 2)).toEqual([
      { kind: "drank", who: "ana", health: CAJUINA.heals, ...HERE },
    ]);
    expect(fight.players.get("ana")?.drinks).toBe(1);
    expect(drinkFor(fight, CAJUINA.waitSeconds)).toHaveLength(1);
    expect(drinkFor(fight, CAJUINA.waitSeconds + 1)).toEqual([]);
  });

  test("that is left stays after a fall, and the clothes too", () => {
    const fight = new Fight();
    const fallen = { kind: "fallen", steps: stepsIn(10) } as const;

    fight.place("ana", {
      ...placePlayer(HERE, { drinks: 2, outfit: "mandacaru" }),
      health: 0,
      action: fallen,
    });
    fight.wish("ana", { ...STANDING, wants: ["rise"] });
    fight.step();

    expect(fight.players.get("ana")).toMatchObject({
      drinks: 2,
      outfit: "mandacaru",
      health: FULL_HEALTH,
    });
  });
});
