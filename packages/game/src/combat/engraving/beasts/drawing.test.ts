import { describe, expect, test } from "bun:test";

import type { Fight } from "../../../fight";
import { STANDING } from "../../../players/command";
import { placePlayer } from "../../../players/player";
import {
  enemyOf,
  foesOf,
  HERE,
  hitsOf,
  playerOf,
  press,
  run,
  standAt,
} from "../../eclipse/test-mage";
import { cashewAt, FULL, keep, meetNiri, REST, SOUTH } from "../test-niri";
import { DRAWING } from "./drawing";

/** The jaguar falls here, and he starts four meters away. */
const boss = standAt("enemy-0", "stoneCashew", SOUTH, REST);

/** Puts somebody in this place, without a walk until there. */
function move(fight: Fight, id: string, place: { x: number; z: number }): void {
  const player = fight.players.get(id) ?? placePlayer(place);

  fight.players.set(id, { ...player, x: place.x, z: place.z });
}

describe("the jaguar", () => {
  test("takes who is pointed at, and holds them for 2 seconds", () => {
    const fight = meetNiri([cashewAt(SOUTH.x, SOUTH.z, REST)]);
    const events = keep(fight, 0.7, { wants: ["whirlwind"], target: SOUTH });

    expect(hitsOf(events, "jaguarLeap")).toMatchObject([{ foe: "enemy-0", damage: 50 }]);
    expect(enemyOf(fight).action).toMatchObject({ kind: "dizzy", seconds: 2 });
    expect(foesOf(run(fight, 2), "jaguarBite")).toEqual([]);
  });

  test("bites a boss five times, and does not stop it", () => {
    const fight = meetNiri([boss]);
    const events = keep(fight, 3, { wants: ["whirlwind"], target: SOUTH });

    expect(hitsOf(events, "jaguarLeap")).toMatchObject([{ damage: 50 }]);
    expect(hitsOf(events, "jaguarBite").map(({ damage }) => damage)).toEqual([10, 10, 10, 10, 10]);
    expect(enemyOf(fight).action.kind).toBe("rest");
  });

  test("leaves only its drawing when nobody is there", () => {
    const fight = meetNiri([]);

    expect(foesOf(keep(fight, 1, { wants: ["whirlwind"], target: SOUTH }), "jaguarLeap")).toEqual(
      [],
    );
    expect(fight.called).toMatchObject({ beasts: [], drawings: [{ beast: "jaguar" }] });
  });
});

/** A jaguar that found nobody left its drawing in the south, and this enemy came later. */
function withDrawing(enemies = [cashewAt(SOUTH.x + 5, SOUTH.z, REST)]): Fight {
  const fight = meetNiri(enemies);

  keep(fight, 1, { wants: ["whirlwind"], target: { x: SOUTH.x, z: SOUTH.z - 1 } });

  return fight;
}

const spot = { x: SOUTH.x, z: SOUTH.z - 1 };

describe("a drawing", () => {
  test("rises under his feet, hurts half and leaves no other one", () => {
    const fight = withDrawing();

    expect(fight.called.drawings).toHaveLength(1);
    move(fight, "ana", spot);

    expect(hitsOf(run(fight, 0.6), "jaguarLeap")).toMatchObject([{ foe: "enemy-0", damage: 25 }]);
    run(fight, 3);
    expect(fight.called).toMatchObject({ beasts: [], drawings: [] });
  });

  test("rises under the feet of a friend, for who engraved it", () => {
    const fight = withDrawing();

    fight.place("bia", placePlayer(spot));
    fight.wish("bia", STANDING);

    expect(hitsOf(run(fight, 0.6), "jaguarLeap")).toMatchObject([{ who: "ana", damage: 25 }]);
  });

  test("waits while there is nobody to attack", () => {
    const fight = withDrawing([cashewAt(SOUTH.x + 12, SOUTH.z, REST)]);

    move(fight, "ana", spot);
    run(fight, 1);

    expect(fight.called.drawings).toHaveLength(1);
  });

  test("does not rise under somebody who was there from the start", () => {
    const fight = meetNiri([cashewAt(HERE.x + 5, HERE.z, REST)]);

    keep(fight, 0.5, { wants: ["dash"], target: { x: HERE.x, z: HERE.z - 40 } });
    press(fight, "dash", 1);

    expect(fight.called).toMatchObject({ beasts: [], drawings: [{ beast: "ox" }] });
  });
});

describe("the drawings on the ground", () => {
  test("last for 8 seconds", () => {
    const fight = withDrawing();

    run(fight, DRAWING.lastsFor - 1);
    expect(fight.called.drawings).toHaveLength(1);
    run(fight, 1);
    expect(fight.called.drawings).toEqual([]);
  });

  test("are three at most, and the oldest gives its place", () => {
    const fight = meetNiri([]);

    for (const x of [-3, -1, 1, 3]) {
      fight.players.set("ana", {
        ...playerOf(fight),
        waits: { ...playerOf(fight).waits, whirlwind: 0 },
      });
      keep(fight, 1, { wants: ["whirlwind"], target: { x: SOUTH.x + x, z: SOUTH.z } });
    }

    expect(fight.called.drawings).toHaveLength(DRAWING.most);
    expect(Math.min(...fight.called.drawings.map(({ x }) => x))).toBeCloseTo(SOUTH.x - 1, 1);
  });

  test("are not spent on the page of the peacock, but rest before they rise again", () => {
    const fight = withDrawing([
      standAt("enemy-0", "stoneCashew", { x: SOUTH.x + 4, z: SOUTH.z }, REST),
    ]);

    fight.players.set("ana", { ...playerOf(fight), ...FULL });
    keep(fight, 0.6, { wants: ["skySword"], target: spot });

    const leaps = [0, 1, 2].flatMap(() => {
      move(fight, "ana", spot);
      const events = run(fight, 0.4);

      move(fight, "ana", HERE);

      return [...events, ...run(fight, 0.4)];
    });

    expect(foesOf(leaps, "jaguarLeap")).toHaveLength(2);
    expect(fight.called.drawings).toHaveLength(1);
  });
});

test("the ox of a drawing runs over who is on its way, and stops no boss", () => {
  const fight = meetNiri([standAt("enemy-0", "stoneCashew", { x: HERE.x, z: HERE.z + 7 }, REST)]);

  keep(fight, 0.4, { wants: ["dash"], target: { x: HERE.x, z: HERE.z + 40 } });
  press(fight, "dash", 0.1);

  const places = fight.called.drawings;

  move(fight, "ana", { x: HERE.x - 6, z: HERE.z });
  run(fight, 0.1);

  for (const { x, z } of places) {
    move(fight, "ana", { x, z });
  }

  expect(hitsOf(run(fight, 1), "risenOx")).toMatchObject([{ foe: "enemy-0", damage: 40 }]);
  expect(enemyOf(fight).action.kind).toBe("rest");
});
