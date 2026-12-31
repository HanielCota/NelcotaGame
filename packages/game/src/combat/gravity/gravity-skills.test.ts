import { describe, expect, test } from "bun:test";

import { type Gifts, NO_GIFTS } from "../../blessings/blessings";
import type { Fight } from "../../fight";
import { metersBetween, pointAhead } from "../../geometry/shapes";
import { PLACES } from "../../map/places";
import { hasFloor } from "../../movement/floor";
import { STANDING } from "../../players/command";
import { placePlayer } from "../../players/player";
import { STEPS_PER_SECOND } from "../../time";
import {
  enemyOf,
  foesOf,
  HERE,
  hitsOf,
  hold,
  landingsOf,
  playerOf,
  press,
  run,
  standAt,
} from "../eclipse/test-mage";
import { GRAVITY, LEVITATION, REPULSION } from "./gravity-skills";
import { cashewAt, FULL, keep, meetNiri } from "./test-niri";

const ONE_STEP = 1 / STEPS_PER_SECOND;
/** To the south of him, where nothing stands. */
const SOUTH = { x: HERE.x, z: HERE.z + 4 };
const LANDING = { x: HERE.x + 5, z: HERE.z + 3 };

const totalOf = (hits: readonly { damage: number }[]): number =>
  hits.reduce((sum, { damage }) => sum + damage, 0);

/** For how long she has been bringing somebody down, or null. */
function crushSteps(fight: Fight): number | null {
  const { action } = playerOf(fight);

  return action.kind === "crush" ? action.steps : null;
}

describe("the arcane shots", () => {
  test("hurt 10, 10 and 18, and the third pushes for two meters", () => {
    const fight = meetNiri([cashewAt(SOUTH.x, SOUTH.z, { action: { kind: "rest", steps: -999 } })]);
    const shots = hold(fight, 1.3, { target: SOUTH });
    const damageOf = (kind: "arcaneBolt" | "strongArcaneBolt"): number[] =>
      hitsOf(shots, kind).map(({ damage }) => damage);

    expect([damageOf("arcaneBolt"), damageOf("strongArcaneBolt")]).toEqual([[10, 10], [18]]);
    expect(enemyOf(fight).z - SOUTH.z).toBeCloseTo(2, 0);
  });
});

describe("the levitation", () => {
  test("holds who is pointed at in the air for as long as the button is held", () => {
    const fight = meetNiri([cashewAt(SOUTH.x, SOUTH.z)]);

    keep(fight, 2, { wants: ["whirlwind"], isHolding: true, target: SOUTH });
    expect(enemyOf(fight).height).toBeCloseTo(LEVITATION.height, 1);
    expect(playerOf(fight).action).toMatchObject({ kind: "levitation", foe: "enemy-0" });
  });

  test("throws them where he points when he lets go, with 45 for them and 35 for who is there", () => {
    const fight = meetNiri([
      cashewAt(SOUTH.x, SOUTH.z),
      cashewAt(LANDING.x + 1.5, LANDING.z, {}, "enemy-1"),
    ]);

    keep(fight, 1, { wants: ["whirlwind"], isHolding: true, target: SOUTH });
    keep(fight, 0.3, { isHolding: true, target: LANDING });

    const hits = hitsOf(keep(fight, 1, { target: LANDING }), "hurl");

    expect(hits).toMatchObject([
      { foe: "enemy-0", damage: 45 },
      { foe: "enemy-1", damage: 35 },
    ]);
    expect(metersBetween(enemyOf(fight), LANDING)).toBeLessThan(1);
    expect(enemyOf(fight).height).toBe(0);
  });

  test("throws by itself after 4 seconds", () => {
    const fight = meetNiri([cashewAt(SOUTH.x, SOUTH.z)]);
    const before = keep(fight, 3.9, { wants: ["whirlwind"], isHolding: true, target: SOUTH });
    const after = keep(fight, 1, { isHolding: true, target: LANDING });

    expect(foesOf(before, "hurl")).toEqual([]);
    expect(foesOf(after, "hurl")).toEqual(["enemy-0"]);
  });

  test("slams three times and no more, with 20 each", () => {
    const fight = meetNiri([cashewAt(SOUTH.x, SOUTH.z)]);

    keep(fight, 0.6, { wants: ["whirlwind"], isHolding: true, target: SOUTH });

    const slams = hitsOf(
      hold(fight, 3, { isHolding: true, target: SOUTH, wants: ["swing"] }),
      "slam",
    );

    expect(slams.map(({ damage }) => damage)).toEqual([20, 20, 20]);
    expect(enemyOf(fight).height).toBeGreaterThan(1.5);
  });

  test("makes everybody hurt them 40% more", () => {
    const fight = meetNiri([cashewAt(SOUTH.x, SOUTH.z)]);

    fight.place("bia", placePlayer({ x: SOUTH.x + 1.5, z: SOUTH.z }, { hero: "swordswoman" }));
    keep(fight, 0.6, { wants: ["whirlwind"], isHolding: true, target: SOUTH });
    fight.wish("bia", {
      walk: { x: 0, z: 0 },
      isSprinting: false,
      isHolding: false,
      target: SOUTH,
      lockedOn: null,
      wants: ["swing"],
    });

    expect(hitsOf(keep(fight, 0.3, { isHolding: true, target: SOUTH }), "swing")).toMatchObject([
      { who: "bia", damage: 14 },
    ]);
  });
});

describe("the end of a levitation", () => {
  test("lets go when he rolls", () => {
    const fight = meetNiri([cashewAt(SOUTH.x, SOUTH.z)]);

    keep(fight, 1, { wants: ["whirlwind"], isHolding: true, target: SOUTH });

    const events = keep(fight, 1, { wants: ["dodge"], isHolding: true, target: SOUTH });

    expect(foesOf(events, "hurl")).toEqual([]);
    expect(enemyOf(fight).height).toBe(0);
    expect(fight.called.grasps).toEqual([]);
  });

  test("ends when somebody defeats who was in the air", () => {
    const fight = meetNiri([cashewAt(SOUTH.x, SOUTH.z)]);

    keep(fight, 1, { wants: ["whirlwind"], isHolding: true, target: SOUTH });
    Object.assign(enemyOf(fight), { health: 0, action: { kind: "dying", steps: 0 } });
    keep(fight, 0.1, { isHolding: true, target: SOUTH });

    expect(fight.called.grasps).toEqual([]);
    expect(playerOf(fight).action.kind).toBe("free");
  });

  test("is ready at once after a collision that defeats somebody", () => {
    const fight = meetNiri([cashewAt(SOUTH.x, SOUTH.z, { health: 40 })]);

    press(fight, "whirlwind", 0.5, { target: SOUTH });
    expect(playerOf(fight).waits.whirlwind).toBeGreaterThan(0);
    run(fight, 0.8);
    expect(playerOf(fight).waits.whirlwind).toBe(0);
  });

  test.each([
    [0, 1],
    [1, 1.2],
    [2, 1.4],
    [3, 1.6],
  ])("gives more power with %d of the guiding star", (stars, share) => {
    const powerWith = (taken: Gifts["taken"]): number => {
      const fight = meetNiri([cashewAt(SOUTH.x, SOUTH.z)], { gifts: { ...NO_GIFTS, taken } });

      keep(fight, 2, { wants: ["whirlwind"], isHolding: true, target: SOUTH });

      return playerOf(fight).power;
    };

    const usual = powerWith([]);

    expect(powerWith(Array.from({ length: stars }, () => "star" as const))).toBe(
      Math.round(usual * share),
    );
  });

  test("gives power while he holds an enemy", () => {
    const fight = meetNiri([cashewAt(SOUTH.x, SOUTH.z)]);

    keep(fight, 2, { wants: ["whirlwind"], isHolding: true, target: SOUTH });
    expect(playerOf(fight).power).toBeGreaterThan(15);
  });

  test("throws no enemy through a wall", () => {
    const { x, z } = PLACES.ranch;
    const house = { x: -11.6, z: 30.2 };
    const fight = meetNiri([cashewAt(house.x, house.z + 7)], placePlayer({ x, z }));

    fight.place("ana", placePlayer({ x: house.x, z: house.z + 9 }, { hero: "gravityMage" }));
    keep(fight, 1, { wants: ["whirlwind"], isHolding: true, lockedOn: "enemy-0" });
    keep(fight, 1, { target: house });

    expect(enemyOf(fight).z).toBeGreaterThan(house.z + 3);
  });
});

describe("what he throws when nobody floats", () => {
  test("is a stone in the open field", () => {
    const fight = meetNiri([]);

    keep(fight, 1, { wants: ["whirlwind"], isHolding: true, target: SOUTH });
    expect(fight.called.grasps).toMatchObject([{ thing: "stone", owner: "ana" }]);
    expect(landingsOf(keep(fight, 1, { target: LANDING }), "hurl")).toHaveLength(1);
  });

  test("is a crate or a barrel beside a house", () => {
    const beside = { x: -7, z: 36 };
    const things = Array.from({ length: 12 }, () => {
      const fight = meetNiri([]);

      fight.place("ana", placePlayer(beside, { hero: "gravityMage" }));
      keep(fight, 0.5, { wants: ["whirlwind"], isHolding: true });

      return fight.called.grasps[0]?.thing;
    });

    expect(things).not.toContain("stone");
    expect(things).not.toContain(undefined);
  });

  test("a boss stays on the ground, gets weak, and takes a stone", () => {
    const fight = meetNiri([standAt("enemy-0", "stoneCashew", SOUTH, {})]);

    keep(fight, 1, { wants: ["whirlwind"], isHolding: true, target: SOUTH });
    expect(enemyOf(fight)).toMatchObject({ height: 0 });
    expect(enemyOf(fight).weakSteps).toBeGreaterThan(0);
    expect(fight.called.grasps).toMatchObject([{ foe: null }]);

    const [hit] = hitsOf(keep(fight, 1, { target: SOUTH }), "hurl");

    expect(hit?.damage).toBeCloseTo(45 * 1.4);
  });

  test("a boss is no longer weak a moment after he lets go", () => {
    const fight = meetNiri([standAt("enemy-0", "stoneCashew", SOUTH, {})]);

    keep(fight, 1, { wants: ["whirlwind"], isHolding: true, target: SOUTH });
    keep(fight, GRAVITY.bossWeakSeconds + 0.5, {});

    expect(enemyOf(fight).weakSteps).toBe(0);
  });
});

describe("the repulsion", () => {
  test("hurts and throws away everybody inside 6 meters", () => {
    const rest = { action: { kind: "rest", steps: -999 } } as const;
    const fight = meetNiri([
      cashewAt(SOUTH.x, SOUTH.z, rest),
      cashewAt(HERE.x + 9, HERE.z, rest, "enemy-1"),
    ]);

    expect(hitsOf(press(fight, "dash", 0.8), "repulsion")).toMatchObject([
      { foe: "enemy-0", damage: REPULSION.damage },
    ]);
    expect(metersBetween(enemyOf(fight), HERE)).toBeGreaterThan(8);
  });

  test("hurts more and stuns for 2 seconds who hits a wall", () => {
    const wall = { x: -11.6, z: 30.2 + 6 };
    const rest = { action: { kind: "rest", steps: -999 } } as const;
    const fight = meetNiri([cashewAt(wall.x, wall.z, rest)]);

    fight.place("ana", placePlayer({ x: wall.x, z: wall.z + 2.5 }, { hero: "gravityMage" }));

    const crashes = hitsOf(press(fight, "dash", 0.7), "wallCrash");

    expect(crashes).toMatchObject([{ foe: "enemy-0", damage: 25 }]);
    expect(enemyOf(fight).action).toMatchObject({ kind: "dizzy", seconds: 2 });
  });
});

describe("the collapse", () => {
  test("lifts everybody inside 10 meters, and smashes them where he chooses", () => {
    const near = cashewAt(HERE.x - 6, HERE.z);
    const far = cashewAt(HERE.x + 16, HERE.z, {}, "enemy-1");
    const other = cashewAt(HERE.x, HERE.z + 7, {}, "enemy-2");
    const fight = meetNiri([near, far, other], FULL);

    keep(fight, 1.6, { wants: ["skySword"], target: SOUTH });
    expect(enemyOf(fight).height).toBeGreaterThan(1.5);
    expect(enemyOf(fight, "enemy-1").height).toBe(0);

    const events = keep(fight, 1.4, { target: LANDING });

    expect(hitsOf(events, "collapse")).toMatchObject([
      { foe: "enemy-0", damage: 150 },
      { foe: "enemy-2", damage: 150 },
    ]);
    expect(metersBetween(enemyOf(fight), LANDING)).toBeLessThan(1.5);
    expect(enemyOf(fight).action).toMatchObject({ kind: "dizzy", seconds: 3 });
    expect(playerOf(fight).power).toBe(0);
  });

  test("falls sooner when he attacks", () => {
    const fight = meetNiri([cashewAt(SOUTH.x, SOUTH.z)], FULL);

    keep(fight, 1.3, { wants: ["skySword"], target: LANDING });
    expect(foesOf(keep(fight, 0.4, { wants: ["swing"], target: LANDING }), "collapse")).toEqual([
      "enemy-0",
    ]);
  });

  test("still ends on the ground when he falls in the middle of it", () => {
    // From one side of the lagoon to the other, over water where nobody can walk.
    const [shore, other] = [{ x: -44, z: 12 }, pointAhead({ x: -44, z: 12 }, 0.8, 8)];
    const caster = pointAhead(shore, 0.8, -2);
    const fight = meetNiri([cashewAt(shore.x, shore.z)], { ...FULL, ...caster });

    keep(fight, 1.5, { wants: ["skySword"], target: other });
    fight.wish("ana", { ...STANDING, target: other, wants: ["swing"] });

    while (crushSteps(fight) !== 10) {
      fight.step();
    }

    fight.players.set("ana", {
      ...playerOf(fight),
      health: 0,
      action: { kind: "fallen", steps: 0 },
    });
    expect(hasFloor(enemyOf(fight))).toBe(false);
    run(fight, 1);

    expect(hasFloor(enemyOf(fight))).toBe(true);
    expect(metersBetween(enemyOf(fight), other)).toBeLessThan(1.5);
  });

  test("needs all the power", () => {
    const fight = meetNiri([cashewAt(SOUTH.x, SOUTH.z)], { power: FULL.power - 1 });

    keep(fight, ONE_STEP, { wants: ["skySword"], target: SOUTH });
    expect(playerOf(fight).action.kind).toBe("free");
  });
});

test("the damage of a whole levitation is 105 with its three slams", () => {
  const fight = meetNiri([cashewAt(SOUTH.x, SOUTH.z)]);

  keep(fight, 0.6, { wants: ["whirlwind"], isHolding: true, target: SOUTH });

  const slams = hitsOf(hold(fight, 1.6, { isHolding: true, target: SOUTH }), "slam");
  const thrown = hitsOf(keep(fight, 1, { target: LANDING }), "hurl");

  expect(totalOf(slams) + totalOf(thrown)).toBe(105);
});
