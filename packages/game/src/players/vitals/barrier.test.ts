import { describe, expect, test } from "bun:test";

import { takeBlow } from "../../combat/received/take-blow";
import { PLACES } from "../../map/places";
import type { MatchEvent } from "../../match-event";
import { stepsIn } from "../../time";
import { placePlayer, type Player } from "../player";
import type { Barrier } from "./barrier";

const FOE = { id: "enemy", x: 0, z: 0, radius: 1 };

function strike(
  barrier: Barrier | null,
  damage: number,
  more: Partial<Player> = {},
): { after: Player; events: MatchEvent[] } {
  const events: MatchEvent[] = [];
  const player = { ...placePlayer(PLACES.stoneCircle), barrier, ...more };

  return {
    after: takeBlow("ana", player, { foe: FOE, damage, ailment: "frozen", thrownTo: null }, events),
    events,
  };
}

const COVER: Barrier = { owner: "bia", health: 25, steps: stepsIn(4) };

describe("a barrier", () => {
  test("that takes the whole blow stops its ailment too, and tells nobody that they were hurt", () => {
    const { after, events } = strike(COVER, 10);

    expect(after).toMatchObject({ health: 100, ailment: null, barrier: { health: 15 } });
    expect(events.map(({ kind }) => kind)).toEqual(["absorbed"]);
  });

  test("that breaks lets the rest of the blow through, with its ailment", () => {
    const { after, events } = strike(COVER, 40);

    expect(after).toMatchObject({ health: 85, ailment: { kind: "frozen" }, barrier: null });
    expect(events.map(({ kind }) => kind)).toEqual(["absorbed", "hurt", "afflicted"]);
  });

  test("ends exactly when it has nothing left", () => {
    expect(strike(COVER, 25).after).toMatchObject({ health: 100, barrier: null });
  });

  test("is not spent while nothing can hurt", () => {
    const { after, events } = strike(COVER, 10, { safeSteps: 20 });

    expect(after.barrier).toEqual(COVER);
    expect(events).toEqual([]);
  });
});
