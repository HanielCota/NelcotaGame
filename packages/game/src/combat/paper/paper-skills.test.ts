import { describe, expect, test } from "bun:test";

import { STANDING } from "../../players/command";
import { stepsIn } from "../../time";
import {
  enemyOf,
  foesOf,
  HERE,
  hitsOf,
  hold,
  landingsOf,
  playerOf,
  run,
  standAt,
} from "../eclipse/test-mage";
import { cashewAt, FULL, keep, meetNiri, REST, SOUTH } from "./test-angel";

const sumOf = (hits: readonly { damage: number }[]): number =>
  hits.reduce((sum, { damage }) => sum + damage, 0);

describe("the paper stars", () => {
  test("are three, five and seven of 6 of damage", () => {
    const fight = meetNiri([standAt("enemy-0", "stoneCashew", SOUTH, REST)]);
    const hits = hitsOf([...hold(fight, 1.1, { target: SOUTH }), ...run(fight, 0.8)], "paperStar");

    expect(hits).toHaveLength(3 + 5 + 7);
    expect(hits.every(({ damage }) => damage === 6)).toBeTrue();
  });

  test("let him walk to one side while he looks at another", () => {
    const fight = meetNiri([cashewAt(SOUTH.x, SOUTH.z)]);

    hold(fight, 0.6, { target: SOUTH, walk: { x: 1, z: 0 } });

    expect(playerOf(fight).x).toBeGreaterThan(HERE.x + 1);
    expect(Math.abs(playerOf(fight).heading)).toBeLessThan(1.2);
  });
});

describe("the butterflies", () => {
  test("stay on a body for 2 seconds, and then each one hurts 10", () => {
    const fight = meetNiri([cashewAt(SOUTH.x, SOUTH.z)]);

    expect(
      foesOf(keep(fight, 2, { wants: ["whirlwind"], target: SOUTH }), "butterflyBurst"),
    ).toEqual([]);

    const hits = hitsOf(run(fight, 2), "butterflyBurst");

    expect(hits).toHaveLength(12);
    expect(sumOf(hits)).toBe(120);
  });

  test("share the enemies, and look for another one when theirs is gone", () => {
    const [near, far] = [
      cashewAt(SOUTH.x - 2, SOUTH.z, { health: 1 }),
      cashewAt(SOUTH.x + 2, SOUTH.z, {}, "enemy-1"),
    ];
    const shared = foesOf(
      keep(meetNiri([{ ...near, health: 500 }, far]), 4, { wants: ["whirlwind"], target: SOUTH }),
      "butterflyBurst",
    );

    expect(shared.filter((foe) => foe === "enemy-0")).toHaveLength(6);
    expect(shared.filter((foe) => foe === "enemy-1")).toHaveLength(6);

    const events = keep(meetNiri([near, far]), 6, { wants: ["whirlwind"], target: SOUTH });
    const left = foesOf(events, "butterflyBurst");

    expect(landingsOf(events, "butterflyBurst")).toHaveLength(12);
    expect(left.filter((foe) => foe === "enemy-0")).toHaveLength(1);
    expect(left.filter((foe) => foe === "enemy-1").length).toBeGreaterThan(6);
  });

  test("go away when nobody is there", () => {
    const fight = meetNiri([]);

    // They fly for 5 seconds. Far away, some of them find the tree of a boss and stay on it for 2.
    keep(fight, 8, { wants: ["whirlwind"], target: SOUTH });

    expect(fight.called.read().butterflies).toEqual([]);
  });
});

describe("the white burial", () => {
  test("holds who is inside for 3 seconds, and blows up for 100", () => {
    const fight = meetNiri([cashewAt(SOUTH.x, SOUTH.z)]);

    expect(hitsOf(keep(fight, 1, { wants: ["dash"], target: SOUTH }), "burialBurst")).toEqual([]);
    expect(enemyOf(fight).action).toMatchObject({ kind: "dizzy", seconds: 3 });

    expect(hitsOf(run(fight, 3), "burialBurst")).toMatchObject([{ foe: "enemy-0", damage: 100 }]);
    expect(fight.called.read().cocoons).toEqual([]);
  });

  test("only makes a boss slower", () => {
    const fight = meetNiri([standAt("enemy-0", "stoneCashew", SOUTH, REST)]);

    keep(fight, 1, { wants: ["dash"], target: SOUTH });

    expect(enemyOf(fight).action.kind).toBe("rest");
    expect(enemyOf(fight).slowSteps).toBeGreaterThan(0);
  });

  test("blows up at once when it closes on nobody", () => {
    const events = keep(meetNiri([]), 1, { wants: ["dash"], target: SOUTH });

    expect(landingsOf(events, "burialBurst")).toHaveLength(1);
  });
});

describe("the dance of the sheets", () => {
  test("cuts who is around five times, and nothing hurts him meanwhile", () => {
    const fight = meetNiri([standAt("enemy-0", "stoneCashew", SOUTH, REST)]);

    fight.wish("ana", { ...STANDING, wants: ["parry"], walk: { x: 0, z: 0.25 } });

    const hits = Array.from({ length: stepsIn(2.4) }, () => {
      const events = fight.step();

      expect(playerOf(fight).safeSteps).toBeGreaterThan(0);

      return hitsOf(events, "sheetDance");
    }).flat();

    expect(hits.length).toBeGreaterThanOrEqual(4);
    expect(hits.every(({ damage }) => damage === 15)).toBeTrue();
  });

  test("goes through enemies", () => {
    const fight = meetNiri([standAt("enemy-0", "stoneCashew", SOUTH, REST)]);

    keep(fight, 1.5, { wants: ["parry"], walk: { x: 0, z: 1 } });

    expect(playerOf(fight).z).toBeGreaterThan(SOUTH.z + 2);
    expect(playerOf(fight).x).toBeCloseTo(HERE.x);
  });

  test("ends with an attack, and so does its protection", () => {
    const fight = meetNiri([]);

    keep(fight, 0.5, { wants: ["parry"] });
    keep(fight, 0.1, { wants: ["swing"], target: SOUTH });

    expect(playerOf(fight)).toMatchObject({ action: { kind: "starThrow" }, safeSteps: 0 });
  });
});

describe("the clones", () => {
  test("run to three enemies, and each one blows up for 60", () => {
    const foes = [-6, 0, 6].map((aside, index) =>
      cashewAt(HERE.x + aside, HERE.z + 7, {}, `enemy-${index}`),
    );
    const hits = hitsOf(
      keep(meetNiri(foes), 3, { wants: ["clones"], target: SOUTH }),
      "cloneBurst",
    );

    expect(hits.map(({ foe }) => foe).toSorted()).toEqual(["enemy-0", "enemy-1", "enemy-2"]);
    expect(hits.every(({ damage }) => damage === 60)).toBeTrue();
  });

  test("wait 13 seconds, and no other button waits with them", () => {
    const fight = meetNiri([]);

    keep(fight, 0.1, { wants: ["clones"], target: SOUTH });

    const { clones, whirlwind, dash } = playerOf(fight).waits;

    expect(clones).toBeGreaterThan(stepsIn(12.8));
    expect([whirlwind, dash]).toEqual([0, 0]);
  });
});

describe("the ocean of sheets", () => {
  test("gives 700 of damage to who stays inside, and spends all the power", () => {
    const fight = meetNiri(
      [standAt("enemy-0", "stoneCashew", SOUTH, { ...REST, health: 9e5 })],
      FULL,
    );
    const events = keep(fight, 13, { wants: ["skySword"], target: SOUTH });
    const [blasts, last] = [hitsOf(events, "oceanBlast"), hitsOf(events, "oceanEnd")];

    expect(blasts).toHaveLength(50);
    expect(last).toMatchObject([{ damage: 200 }]);
    expect(sumOf([...blasts, ...last])).toBe(700);
    expect(playerOf(fight).power).toBe(0);
    expect(fight.called.read().paperOceans).toEqual([]);
  });

  test("holds the feet of who is inside, and not of who is outside", () => {
    const fight = meetNiri(
      [cashewAt(SOUTH.x, SOUTH.z), cashewAt(HERE.x + 26, HERE.z, {}, "enemy-1")],
      FULL,
    );

    keep(fight, 3, { wants: ["skySword"], target: SOUTH });

    expect(enemyOf(fight).sunkSteps).toBeGreaterThan(0);
    expect(enemyOf(fight, "enemy-1").sunkSteps).toBe(0);
  });

  test("needs all the power", () => {
    const fight = meetNiri([], { power: FULL.power - 1 });

    keep(fight, 0.1, { wants: ["skySword"], target: SOUTH });

    expect(playerOf(fight).action.kind).toBe("free");
  });
});
