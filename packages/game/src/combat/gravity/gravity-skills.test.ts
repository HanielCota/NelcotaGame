import { describe, expect, test } from "bun:test";

import type { Fight } from "../../fight";
import { metersBetween, pointAhead } from "../../geometry/shapes";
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
  playerOf,
  press,
  run,
  standAt,
} from "../eclipse/test-mage";
import { REPULSION } from "./gravity-skills";
import { cashewAt, FULL, keep, meetNiri } from "./test-niri";

const ONE_STEP = 1 / STEPS_PER_SECOND;
/** To the south of him, where nothing stands. */
const SOUTH = { x: HERE.x, z: HERE.z + 4 };
const LANDING = { x: HERE.x + 5, z: HERE.z + 3 };
const REST = { action: { kind: "rest", steps: -999 } } as const;

/** For how long she has been bringing somebody down, or null. */
function crushSteps(fight: Fight): number | null {
  const { action } = playerOf(fight);

  return action.kind === "crush" ? action.steps : null;
}

describe("the arcane shots", () => {
  test("hurt 9, 9 and 18, and the third pushes for two meters", () => {
    const fight = meetNiri([cashewAt(SOUTH.x, SOUTH.z, REST)]);
    const shots = hold(fight, 1.1, { target: SOUTH });
    const damageOf = (kind: "arcaneBolt" | "strongArcaneBolt"): number[] =>
      hitsOf(shots, kind).map(({ damage }) => damage);

    expect([damageOf("arcaneBolt"), damageOf("strongArcaneBolt")]).toEqual([[9, 9], [18]]);
    expect(enemyOf(fight).z - SOUTH.z).toBeCloseTo(2, 0);
  });
});

describe("the repulsion", () => {
  test("hurts and throws away everybody inside 7 meters", () => {
    const fight = meetNiri([
      cashewAt(SOUTH.x, SOUTH.z, REST),
      cashewAt(HERE.x + 10, HERE.z, REST, "enemy-1"),
    ]);

    expect(hitsOf(press(fight, "dash", 0.8), "repulsion")).toMatchObject([
      { foe: "enemy-0", damage: REPULSION.damage },
    ]);
    expect(metersBetween(enemyOf(fight), HERE)).toBeGreaterThan(8);
  });

  test("hurts more and stuns for 2 seconds who hits a wall", () => {
    const wall = { x: -11.6, z: 30.2 + 6 };
    const fight = meetNiri([cashewAt(wall.x, wall.z, REST)]);

    fight.place("ana", placePlayer({ x: wall.x, z: wall.z + 2.5 }, { hero: "gravityMage" }));

    const crashes = hitsOf(press(fight, "dash", 0.7), "wallCrash");

    expect(crashes).toMatchObject([{ foe: "enemy-0", damage: REPULSION.wallDamage }]);
    expect(enemyOf(fight).action).toMatchObject({ kind: "dizzy", seconds: 2 });
  });
});

describe("the collapse", () => {
  test("lifts everybody inside 11 meters, and brings them to where he points", () => {
    const near = cashewAt(HERE.x - 6, HERE.z);
    const far = cashewAt(HERE.x + 17, HERE.z, {}, "enemy-1");
    const other = cashewAt(HERE.x, HERE.z + 7, {}, "enemy-2");
    const fight = meetNiri([near, far, other], FULL);

    keep(fight, 1.6, { wants: ["skySword"], target: LANDING });
    expect(enemyOf(fight).height).toBeGreaterThan(1.5);
    expect(metersBetween(enemyOf(fight), LANDING)).toBeLessThan(2);
    expect(enemyOf(fight, "enemy-1").height).toBe(0);
  });

  test("smashes them when he attacks", () => {
    const near = cashewAt(HERE.x - 6, HERE.z);
    const other = cashewAt(HERE.x, HERE.z + 7, {}, "enemy-2");
    const fight = meetNiri([near, other], FULL);

    keep(fight, 1, { wants: ["skySword"], target: SOUTH });

    const events = keep(fight, 0.4, { wants: ["swing"], target: LANDING });

    expect(hitsOf(events, "collapse")).toMatchObject([
      { foe: "enemy-0", damage: 180 },
      { foe: "enemy-2", damage: 180 },
    ]);
    expect(enemyOf(fight).action).toMatchObject({ kind: "dizzy", seconds: 3 });
    expect(playerOf(fight).power).toBe(0);
  });

  test("closes by itself after 4 seconds", () => {
    const fight = meetNiri([cashewAt(SOUTH.x, SOUTH.z)], FULL);

    expect(foesOf(keep(fight, 3.9, { wants: ["skySword"], target: LANDING }), "collapse")).toEqual(
      [],
    );
    expect(foesOf(keep(fight, 0.5, { target: LANDING }), "collapse")).toEqual(["enemy-0"]);
  });

  test("lifts a boss too, and leaves it dizzy", () => {
    const fight = meetNiri([standAt("enemy-0", "stoneCashew", SOUTH, REST)], FULL);

    keep(fight, 1.2, { wants: ["skySword"], target: SOUTH });
    expect(enemyOf(fight).height).toBeGreaterThan(1.5);
    keep(fight, 0.4, { wants: ["swing"], target: SOUTH });
    expect(enemyOf(fight)).toMatchObject({ height: 0, action: { kind: "dizzy" } });
  });
});

describe("the end of the collapse", () => {
  test("still ends on the ground when he falls in the middle of it", () => {
    // From one side of the lagoon to the other, over water where nobody can walk.
    const [shore, other] = [{ x: -44, z: 12 }, pointAhead({ x: -44, z: 12 }, 0.8, 8)];
    const caster = pointAhead(shore, 0.8, -2);
    const fight = meetNiri([cashewAt(shore.x, shore.z)], { ...FULL, ...caster });

    keep(fight, 1.5, { wants: ["skySword"], target: shore });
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
