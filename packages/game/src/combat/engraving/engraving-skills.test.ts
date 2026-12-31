import { describe, expect, test } from "bun:test";

import { metersBetween } from "../../geometry/shapes";
import { STANDING } from "../../players/command";
import { placePlayer } from "../../players/player";
import {
  enemyOf,
  foesOf,
  HERE,
  hitsOf,
  hold,
  playerOf,
  press,
  run,
  standAt,
} from "../eclipse/test-mage";
import { OX_RIDE, PAGE_FOLD } from "./engraving-skills";
import { cashewAt, FULL, keep, meetNiri, REST, SOUTH } from "./test-niri";

describe("the cuts of the gouge", () => {
  test("hurt 10 and 10, and the third is a falcon of 20 that goes through everybody", () => {
    const near = cashewAt(HERE.x, HERE.z + 2.5, REST);
    const far = cashewAt(HERE.x, HERE.z + 10, REST, "enemy-1");
    const fight = meetNiri([near, far]);
    // The falcon still flies for a while after the last cut.
    const events = [...hold(fight, 0.9, { target: SOUTH }), ...run(fight, 0.4)];

    expect(hitsOf(events, "gougeCut").map(({ damage }) => damage)).toEqual([10, 10]);
    expect(hitsOf(events, "paperFalcon")).toMatchObject([
      { foe: "enemy-0", damage: 20 },
      { foe: "enemy-1", damage: 20 },
    ]);
  });

  test("let him walk to one side while he looks at another", () => {
    const fight = meetNiri([cashewAt(HERE.x, HERE.z + 2.5, REST)]);

    hold(fight, 0.6, { target: SOUTH, walk: { x: 1, z: 0 } });

    expect(playerOf(fight).x).toBeGreaterThan(HERE.x + 1);
    expect(Math.abs(playerOf(fight).heading)).toBeLessThan(1.2);
  });
});

describe("the ride", () => {
  test("tramples everybody on the way once", () => {
    const fight = meetNiri([
      cashewAt(HERE.x, HERE.z + 5, REST),
      cashewAt(HERE.x + 5, HERE.z + 5, REST, "enemy-1"),
    ]);
    const events = keep(fight, 1, { wants: ["dash"], target: { x: HERE.x, z: HERE.z + 40 } });

    expect(hitsOf(events, "oxTrample")).toMatchObject([{ foe: "enemy-0", damage: 60 }]);
  });

  test("hurts a boss more, stops its attack and leaves it dizzy for a second", () => {
    const attack = { action: { kind: "roar", steps: 0 } } as const;
    const fight = meetNiri([standAt("enemy-0", "stoneCashew", SOUTH, attack)]);
    const events = keep(fight, 0.5, { wants: ["dash"], target: { x: HERE.x, z: HERE.z + 40 } });

    expect(hitsOf(events, "oxTrample")).toMatchObject([{ foe: "enemy-0", damage: 80 }]);
    expect(enemyOf(fight).action).toMatchObject({ kind: "dizzy", seconds: 1 });
  });

  test("goes where the mouse is, and ends by itself", () => {
    const fight = meetNiri([]);

    keep(fight, 1, { wants: ["dash"], target: { x: HERE.x, z: HERE.z + 40 } });
    keep(fight, 0.8, { target: { x: HERE.x + 40, z: HERE.z + 8 } });
    expect(playerOf(fight).x).toBeGreaterThan(HERE.x + 3);

    keep(fight, 0.4, {});
    expect(playerOf(fight).action.kind).toBe("free");
  });

  test("ends when he asks again, and the second press spends nothing", () => {
    const fight = meetNiri([]);

    keep(fight, 0.6, { wants: ["dash"], target: SOUTH });

    const { stamina } = playerOf(fight);

    press(fight, "dash", 0.1);

    expect(playerOf(fight).action.kind).toBe("free");
    expect(playerOf(fight).stamina).toBe(stamina);
    expect(playerOf(fight).waits.dash).toBeGreaterThan(0);
    expect(fight.called.drawings).toMatchObject([{ beast: "ox", owner: "ana" }]);
  });

  test("does not start while thorns hold the feet", () => {
    const ailment = { kind: "rooted", steps: 0 } as const;
    const fight = meetNiri([], { ailment });

    press(fight, "dash", 0.1);

    expect(playerOf(fight).action.kind).toBe("free");
  });
});

describe("the fold", () => {
  test("protects him while he is a drawing, and ends with a cut", () => {
    const fight = meetNiri([cashewAt(HERE.x, HERE.z + 2.5, REST)]);

    press(fight, "parry", 1);
    expect(playerOf(fight).safeSteps).toBeGreaterThan(0);

    const events = run(fight, 1.1);

    expect(hitsOf(events, "pageCut")).toMatchObject([{ foe: "enemy-0", damage: 40 }]);
    expect(playerOf(fight)).toMatchObject({ safeSteps: 0, action: { kind: "free" } });
  });

  test("lets him slide faster than he runs", () => {
    const fight = meetNiri([]);

    keep(fight, 1, { wants: ["parry"], walk: { x: 0, z: 1 } });

    expect(metersBetween(playerOf(fight), HERE)).toBeGreaterThan(6);
  });

  test("ends sooner when he attacks", () => {
    const fight = meetNiri([cashewAt(HERE.x, HERE.z + 2.5, REST)]);

    press(fight, "parry", PAGE_FOLD.readyAt + 0.05);

    expect(foesOf(press(fight, "swing", 0.2), "pageCut")).toEqual(["enemy-0"]);
  });
});

describe("the peacock", () => {
  test("opens a page that closes after 6 seconds on who is on it", () => {
    const fight = meetNiri(
      [cashewAt(SOUTH.x, SOUTH.z, REST), cashewAt(SOUTH.x + 9, SOUTH.z, REST, "enemy-1")],
      FULL,
    );

    expect(hitsOf(keep(fight, 6.3, { wants: ["skySword"], target: SOUTH }), "pageClose")).toEqual(
      [],
    );
    expect(playerOf(fight).power).toBe(0);
    expect(hitsOf(run(fight, 0.3), "pageClose")).toMatchObject([{ foe: "enemy-0", damage: 160 }]);
    run(fight, 1);
    expect(fight.called.peacockPages).toEqual([]);
  });

  test("needs all the power", () => {
    const fight = meetNiri([], { power: FULL.power - 1 });

    keep(fight, 0.1, { wants: ["skySword"], target: SOUTH });

    expect(playerOf(fight).action.kind).toBe("free");
  });
});

test("the rider who leaves the match takes the ox away", () => {
  const fight = meetNiri([]);

  fight.place("bia", placePlayer(HERE));
  keep(fight, OX_RIDE.readyAt, { wants: ["dash"], target: SOUTH });
  fight.remove("ana");
  fight.wish("bia", STANDING);
  run(fight, 0.1);

  expect(fight.called.drawings).toHaveLength(1);
});
