import { describe, expect, test } from "bun:test";

import { type Gifts, NO_GIFTS } from "../../../blessings/blessings";
import type { Enemy } from "../../../enemies/enemy";
import type { EnemyKind } from "../../../enemies/traits";
import { metersBetween } from "../../../geometry/shapes";
import { fitsBody } from "../../../movement/body";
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
import { BOSS_LEVITATION, GRAVITY, LEVITATION } from "../gravity-skills";
import { cashewAt, keep, meetNiri } from "../test-niri";

/** To the south of him, where nothing stands. */
const SOUTH = { x: HERE.x, z: HERE.z + 4 };
const EAST = { x: HERE.x + 5, z: HERE.z };
const REST = { action: { kind: "rest", steps: -999 } } as const;

function bossAt(x: number, z: number, kind: EnemyKind = "stoneCashew"): Enemy {
  return standAt("enemy-0", kind, { x, z }, REST);
}

describe("the levitation", () => {
  test("one press lifts who is pointed at, and nobody has to hold the button", () => {
    const fight = meetNiri([cashewAt(SOUTH.x, SOUTH.z)]);

    keep(fight, 2, { wants: ["whirlwind"], target: SOUTH });
    expect(enemyOf(fight).height).toBeCloseTo(LEVITATION.height, 1);
    expect(playerOf(fight).action.kind).toBe("levitation");
    expect(playerOf(fight).carried).toMatchObject({ foe: "enemy-0" });
  });

  test("who floats goes where he points, in a moment", () => {
    const fight = meetNiri([cashewAt(SOUTH.x, SOUTH.z)]);

    keep(fight, 0.5, { wants: ["whirlwind"], target: SOUTH });

    for (const target of [EAST, { x: HERE.x - 5, z: HERE.z - 2 }, SOUTH]) {
      keep(fight, 0.6, { target });
      expect(metersBetween(enemyOf(fight), target)).toBeLessThan(0.3);
    }
  });

  test("the attack throws them far away, with damage for everybody on the way", () => {
    const fight = meetNiri([
      cashewAt(SOUTH.x, SOUTH.z),
      cashewAt(HERE.x + 9, HERE.z, REST, "enemy-1"),
    ]);

    keep(fight, 0.5, { wants: ["whirlwind"], target: SOUTH });
    keep(fight, 0.5, { target: EAST });

    const events = keep(fight, 1, { wants: ["swing"], target: EAST });

    expect(hitsOf(events, "hurl")).toMatchObject([{ foe: "enemy-0", damage: 80 }]);
    expect(hitsOf(events, "bump")).toMatchObject([{ foe: "enemy-1", damage: 45 }]);
    expect(metersBetween(enemyOf(fight), HERE)).toBeGreaterThan(12);
    expect(enemyOf(fight).height).toBe(0);
    expect(playerOf(fight).waits.whirlwind).toBeGreaterThan(0);
  });

  test("a second press lets them fall slowly, without a blow", () => {
    const fight = meetNiri([cashewAt(SOUTH.x, SOUTH.z)]);

    keep(fight, 1, { wants: ["whirlwind"], target: SOUTH });

    const events = keep(fight, 1, { wants: ["whirlwind"], target: SOUTH });

    expect(events.filter(({ kind }) => kind === "hit")).toEqual([]);
    expect(enemyOf(fight).height).toBe(0);
    expect(playerOf(fight).carried).toBeNull();
    expect(fight.called.grasps).toEqual([]);
  });
});

describe("the weight of who floats", () => {
  test("throws by itself when it gets too heavy", () => {
    const fight = meetNiri([cashewAt(SOUTH.x, SOUTH.z)]);
    const { mostSeconds } = LEVITATION;
    const before = keep(fight, mostSeconds - 0.1, { wants: ["whirlwind"], target: SOUTH });
    const after = keep(fight, 1, { target: SOUTH });

    expect(foesOf(before, "hurl")).toEqual([]);
    expect(foesOf(after, "hurl")).toEqual(["enemy-0"]);
  });

  test("who floats hits the others when it passes fast", () => {
    const fight = meetNiri([
      cashewAt(HERE.x, HERE.z + 6),
      cashewAt(HERE.x + 4, HERE.z + 4, REST, "enemy-1"),
    ]);

    keep(fight, 0.5, { wants: ["whirlwind"], target: { x: HERE.x, z: HERE.z + 6 } });

    const bumps = hitsOf(keep(fight, 0.5, { target: { x: HERE.x + 8, z: HERE.z + 2 } }), "bump");

    expect(bumps).toMatchObject([{ foe: "enemy-1", damage: 20 }]);
  });

  test("makes everybody hurt them 30% more", () => {
    const fight = meetNiri([cashewAt(SOUTH.x, SOUTH.z)]);

    fight.place("bia", placePlayer({ x: SOUTH.x + 1.5, z: SOUTH.z }, { hero: "swordswoman" }));
    keep(fight, 0.6, { wants: ["whirlwind"], target: SOUTH });
    fight.wish("bia", { ...STANDING, target: SOUTH, wants: ["swing"] });

    expect(hitsOf(keep(fight, 0.3, { target: SOUTH }), "swing")).toMatchObject([
      { who: "bia", damage: 13 },
    ]);
  });
});

describe("what he does while somebody floats", () => {
  test("runs as fast as with an empty hand", () => {
    const fight = meetNiri([cashewAt(SOUTH.x, SOUTH.z)]);

    keep(fight, 0.5, { wants: ["whirlwind"], target: SOUTH });
    keep(fight, 0.6, { target: SOUTH, walk: { x: -1, z: 0 } });
    expect(playerOf(fight).speed).toBeCloseTo(LEVITATION.metersPerSecond, 1);
  });

  test.each(["dodge", "dash", "parry"] as const)("a %s does not let them fall", (want) => {
    const fight = meetNiri([cashewAt(SOUTH.x, SOUTH.z)]);

    keep(fight, 0.5, { wants: ["whirlwind"], target: SOUTH });
    keep(fight, 0.9, { wants: [want], target: SOUTH, walk: { x: 0, z: 0 } });

    expect(enemyOf(fight).height).toBeCloseTo(LEVITATION.height, 1);
    expect(playerOf(fight).action.kind).toBe("levitation");
  });

  test("throws right after the aim is locked on somebody else, through them", () => {
    const fight = meetNiri([
      cashewAt(SOUTH.x, SOUTH.z),
      cashewAt(EAST.x + 2, EAST.z, REST, "enemy-1"),
    ]);

    keep(fight, 0.5, { wants: ["whirlwind"], target: SOUTH });

    const locked = { target: EAST, lockedOn: "enemy-1" };
    const events = [
      ...keep(fight, 0.5, locked),
      ...keep(fight, 0.8, { ...locked, wants: ["swing"] }),
    ];

    expect(foesOf(events, "bump")).toContain("enemy-1");
  });

  test("follows the pointer even with the aim locked on who floats", () => {
    const fight = meetNiri([cashewAt(SOUTH.x, SOUTH.z)]);

    keep(fight, 0.5, { wants: ["whirlwind"], target: SOUTH, lockedOn: "enemy-0" });
    keep(fight, 0.6, { target: EAST, lockedOn: "enemy-0" });
    expect(metersBetween(enemyOf(fight), EAST)).toBeLessThan(0.3);
  });
});

describe("a boss in the air", () => {
  test.each(["stoneCashew", "kingCashew", "fireSerpent"] as const)("%s floats too", (kind) => {
    const fight = meetNiri([bossAt(SOUTH.x, SOUTH.z + 2, kind)]);

    keep(fight, 1, { wants: ["whirlwind"], target: { x: SOUTH.x, z: SOUTH.z + 2 } });
    expect(enemyOf(fight).height).toBeCloseTo(BOSS_LEVITATION.height, 1);
    keep(fight, 1, { target: { x: HERE.x + 6, z: HERE.z } });
    expect(metersBetween(enemyOf(fight), { x: HERE.x + 6, z: HERE.z })).toBeLessThan(0.5);
  });

  test("the throw stops what it was doing, hurts 160 and leaves it dizzy", () => {
    const fight = meetNiri([bossAt(SOUTH.x, SOUTH.z)]);

    keep(fight, 0.5, { wants: ["whirlwind"], target: SOUTH });

    const events = keep(fight, 0.7, { wants: ["swing"], target: SOUTH });

    expect(hitsOf(events, "hurl")).toMatchObject([{ foe: "enemy-0", damage: 160 }]);
    expect(enemyOf(fight).action.kind).toBe("dizzy");
    expect(metersBetween(enemyOf(fight), SOUTH)).toBeGreaterThan(6);
  });

  test("gets heavy after 4 seconds, and is not lifted again at once", () => {
    const fight = meetNiri([bossAt(SOUTH.x, SOUTH.z)]);

    keep(fight, BOSS_LEVITATION.mostSeconds - 0.1, { wants: ["whirlwind"], target: SOUTH });
    expect(enemyOf(fight).height).toBeGreaterThan(0);
    keep(fight, 0.8, { target: SOUTH });
    expect(enemyOf(fight)).toMatchObject({ height: 0 });

    fight.place("bia", placePlayer(HERE, { hero: "gravityMage" }));
    fight.wish("bia", { ...STANDING, lockedOn: "enemy-0", wants: ["whirlwind"] });
    run(fight, 0.6);
    expect(fight.players.get("bia")?.carried).toMatchObject({ foe: null });
  });

  test("is never taken out of the place that it guards", () => {
    const fight = meetNiri([bossAt(SOUTH.x, SOUTH.z)]);

    keep(fight, 3.5, { wants: ["whirlwind"], target: SOUTH, walk: { x: -1, z: 0 } });
    keep(fight, 1.5, { wants: ["swing"], target: { x: HERE.x - 40, z: SOUTH.z } });
    expect(metersBetween(enemyOf(fight), SOUTH)).toBeLessThan(20);
  });
});

describe("the end of a levitation", () => {
  test("comes when somebody defeats who was in the air", () => {
    const fight = meetNiri([cashewAt(SOUTH.x, SOUTH.z)]);

    keep(fight, 1, { wants: ["whirlwind"], target: SOUTH });
    Object.assign(enemyOf(fight), { health: 0, action: { kind: "dying", steps: 0 } });
    keep(fight, 0.1, { target: SOUTH });

    expect(fight.called.grasps).toEqual([]);
    expect(playerOf(fight)).toMatchObject({ carried: null, action: { kind: "free" } });
  });

  test("comes when he falls", () => {
    const fight = meetNiri([cashewAt(SOUTH.x, SOUTH.z)]);

    keep(fight, 1, { wants: ["whirlwind"], target: SOUTH });
    fight.players.set("ana", {
      ...playerOf(fight),
      health: 0,
      action: { kind: "fallen", steps: 0 },
    });
    keep(fight, 1, {});

    expect(enemyOf(fight).height).toBe(0);
    expect(playerOf(fight).carried).toBeNull();
  });

  test("the next one is ready at once after a collision that defeats somebody", () => {
    const fight = meetNiri([cashewAt(SOUTH.x, SOUTH.z, { health: 80 })]);

    keep(fight, 0.5, { wants: ["whirlwind"], target: SOUTH });
    keep(fight, 0.1, { wants: ["swing"], target: SOUTH });
    expect(playerOf(fight).waits.whirlwind).toBeGreaterThan(0);
    run(fight, 0.8);
    expect(playerOf(fight).waits.whirlwind).toBe(0);
  });

  test("takes nobody through a wall, and hurts more who is thrown at it", () => {
    const house = { x: -11.6, z: 30.2 };
    const fight = meetNiri([cashewAt(house.x, house.z + 7)]);

    fight.place("ana", placePlayer({ x: house.x, z: house.z + 11 }, { hero: "gravityMage" }));
    keep(fight, 0.6, { wants: ["whirlwind"], lockedOn: "enemy-0", target: house });
    keep(fight, 0.6, { target: house });
    expect(enemyOf(fight).z).toBeGreaterThan(house.z + 3);

    const [hit] = hitsOf(keep(fight, 1, { wants: ["swing"], target: house }), "hurl");

    expect(hit).toMatchObject({ foe: "enemy-0", damage: 130 });
    expect(fitsBody(enemyOf(fight), 0.35)).toBe(true);
  });
});

describe("the power of a levitation", () => {
  test.each([
    [0, 1],
    [1, 1.2],
    [2, 1.4],
    [3, 1.6],
  ])("gives more power with %d of the guiding star", (stars, share) => {
    const powerWith = (taken: Gifts["taken"]): number => {
      const fight = meetNiri([cashewAt(SOUTH.x, SOUTH.z)], { gifts: { ...NO_GIFTS, taken } });

      keep(fight, 2, { wants: ["whirlwind"], target: SOUTH });

      return playerOf(fight).power;
    };

    const usual = powerWith([]);

    expect(powerWith(Array.from({ length: stars }, () => "star" as const))).toBe(
      Math.round(usual * share),
    );
  });

  test("leaves a boss weak only for a moment", () => {
    const fight = meetNiri([bossAt(SOUTH.x, SOUTH.z)]);

    keep(fight, 1, { wants: ["whirlwind"], target: SOUTH });
    expect(enemyOf(fight).weakSteps).toBeGreaterThan(0);
    keep(fight, 0.5, { wants: ["whirlwind"], target: SOUTH });
    keep(fight, GRAVITY.bossWeakSeconds + 1, {});

    expect(enemyOf(fight).weakSteps).toBe(0);
  });

  test("gives power while he holds an enemy", () => {
    const fight = meetNiri([cashewAt(SOUTH.x, SOUTH.z)]);

    keep(fight, 2, { wants: ["whirlwind"], target: SOUTH });
    expect(playerOf(fight).power).toBeGreaterThan(15);
  });
});

describe("what he throws when nobody floats", () => {
  test("is a stone in the open field, which breaks on the first one that it touches", () => {
    const fight = meetNiri([cashewAt(HERE.x + 10, HERE.z, REST)]);

    keep(fight, 0.5, { wants: ["whirlwind"], target: { x: HERE.x + 3, z: HERE.z } });
    expect(fight.called.grasps).toMatchObject([{ thing: "stone", foe: null, owner: "ana" }]);

    const target = { x: HERE.x + 4, z: HERE.z };

    expect(hitsOf(keep(fight, 1, { wants: ["swing"], target }), "hurl")).toMatchObject([
      { foe: "enemy-0", damage: 80 },
    ]);
  });

  test("is a crate or a barrel beside a house", () => {
    const beside = { x: -7, z: 36 };
    const things = Array.from({ length: 12 }, () => {
      const fight = meetNiri([]);

      fight.place("ana", placePlayer(beside, { hero: "gravityMage" }));
      press(fight, "whirlwind", 0.5);

      return fight.called.grasps[0]?.thing;
    });

    expect(things).not.toContain("stone");
    expect(things).not.toContain(undefined);
  });

  test("comes for the last boss, who grows out of the wall", () => {
    const fight = meetNiri([bossAt(SOUTH.x, SOUTH.z + 4, "cajuBravo")]);

    press(fight, "whirlwind", 0.5, { target: SOUTH });
    expect(enemyOf(fight).height).toBe(0);
    expect(fight.called.grasps).toMatchObject([{ foe: null }]);
  });
});
