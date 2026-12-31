import { describe, expect, test } from "bun:test";

import { speedOf } from "../../enemies/enemy";
import { ENEMIES } from "../../enemies/traits";
import { type GroundPoint, metersBetween, pointAhead } from "../../geometry/shapes";
import { YELLOW_IPES } from "../../map/plants";
import { isInsideSolid, stopsArrow } from "../../movement/solids";
import { STANDING } from "../../players/command";
import { hasFullPower } from "../../players/player";
import { stepsIn } from "../../time";
import { reachOfSkill } from "../aiming/skill-reach";
import { CONSTELLATION, DART, SEAL_CALL, TOTAL_ECLIPSE, UMBRAL_STEP } from "./eclipse-skills";
import { LUNAR_FIELD } from "./lunar-field";
import { MOON_SEAL } from "./moon-seal";
import {
  carry,
  enemyOf,
  foesOf,
  FULL,
  HERE,
  hitsOf,
  hold,
  meet,
  playerOf,
  press,
  run,
  SEALED,
  stand,
  standAt,
} from "./test-mage";

describe("the astral dart", () => {
  test("leaves again and again while the button is held, and she walks meanwhile", () => {
    const fight = meet([stand(6)]);
    const shots = 4;
    const walk = { x: 1, z: 0 };
    const events = hold(fight, DART.seconds * shots, { walk, target: enemyOf(fight) });
    const thrown = events.filter((event) => event.kind === "started");

    expect(thrown).toHaveLength(shots);
    expect(playerOf(fight).x).toBeGreaterThan(HERE.x + 2);
    expect(hitsOf(events, "astralDart").length).toBeGreaterThanOrEqual(shots - 1);
  });

  test("breaks on the first one, and leaves the seal there", () => {
    const fight = meet([stand(4, SEALED), stand(7, {}, 0, "enemy-1")]);

    expect(foesOf(press(fight, "swing", 1), "astralDart")).toEqual(["enemy-0"]);
    expect(enemyOf(fight).seal?.kind).toBe("moon");
  });
});

describe("the seal of the moons", () => {
  const closesAt = SEAL_CALL.callsAt + LUNAR_FIELD.closesAt;

  test("does nothing until the moons meet, and then seals and slows who is inside", () => {
    const fight = meet([stand(5), stand(10, {}, 0, "enemy-1")]);

    press(fight, "whirlwind", closesAt - 0.05, { target: enemyOf(fight) });
    expect(enemyOf(fight)).toMatchObject({ seal: null, slowSteps: 0 });

    run(fight, 0.1);
    expect(enemyOf(fight).seal?.kind).toBe("moon");
    expect(enemyOf(fight).slowSteps).toBeGreaterThan(0);
    expect(enemyOf(fight, "enemy-1").seal).toBeNull();
  });

  test("takes 30% of the speed while somebody is inside", () => {
    const usual = stand(5);

    expect(speedOf({ ...usual, slowSteps: 1 }) / speedOf(usual)).toBeCloseTo(0.7);
    expect(speedOf({ ...usual, slowSteps: 1, chillSteps: 1 })).toBe(
      speedOf({ ...usual, chillSteps: 1 }),
    );
  });

  test("each circle seals each one only once, and it lasts 4 seconds", () => {
    const fight = meet([stand(5)]);

    press(fight, "whirlwind", closesAt + LUNAR_FIELD.activeSeconds + 0.3, {
      target: enemyOf(fight),
    });

    expect(enemyOf(fight).seal?.steps).toBeLessThan(
      stepsIn(MOON_SEAL.seconds) - stepsIn(LUNAR_FIELD.activeSeconds),
    );
    expect(enemyOf(fight).slowSteps).toBe(0);

    run(fight, 2);
    expect(enemyOf(fight).seal).toBeNull();
    expect(fight.called.lunarFields).toEqual([]);
  });

  test("a new one starts the time again, and hurts nobody", () => {
    const old = { seal: { ...SEALED.seal, steps: 30 } };
    const fight = meet([stand(5, old)]);
    const events = press(fight, "whirlwind", closesAt + 0.1, { target: enemyOf(fight) });

    expect(enemyOf(fight).seal?.steps).toBeGreaterThan(stepsIn(MOON_SEAL.seconds) - 10);
    expect(events.filter(({ kind }) => kind === "hit")).toEqual([]);
    expect(playerOf(fight).waits.whirlwind).toBeGreaterThan(stepsIn(SEAL_CALL.wait - 1));
  });
});

describe("the constellation", () => {
  test("opens like a fan when nobody has a seal", () => {
    const fight = meet([]);

    press(fight, "dash", CONSTELLATION.restsAt);

    const headings = fight.called.arrows.map(({ heading }) => heading);

    expect(headings).toHaveLength(CONSTELLATION.crystals);
    expect(Math.max(...headings) - Math.min(...headings)).toBeCloseTo(4 * CONSTELLATION.spread);
  });

  test("the only one with a seal gets the five, over who is on the way, and keeps the seal", () => {
    const fight = meet([stand(9, SEALED), stand(4, {}, 0, "enemy-1")]);
    const events = press(fight, "dash", 1.6);

    expect(foesOf(events, "starCrystal")).toEqual(
      Array.from({ length: CONSTELLATION.crystals }, () => "enemy-0"),
    );
    expect(enemyOf(fight).seal?.kind).toBe("moon");
  });

  test("shares them, and who is closest to the aim comes first", () => {
    const fight = meet([stand(6, SEALED, -4), stand(6, SEALED, 4, "enemy-1")]);
    const events = press(fight, "dash", 1.6, { target: enemyOf(fight, "enemy-1") });
    const foes = foesOf(events, "starCrystal");

    expect(foes.filter((foe) => foe === "enemy-1")).toHaveLength(3);
    expect(foes.filter((foe) => foe === "enemy-0")).toHaveLength(2);
  });
});

/** Beside a tree of the map, looking at it from the north with this much free ground between. */
function behindTree(meters: number): { tree: GroundPoint; spot: GroundPoint } {
  const tree = YELLOW_IPES.find((one) => {
    const spot = pointAhead(one, Math.PI, meters);
    const beyond = pointAhead(one, 0, 3);

    return !stopsArrow(spot) && !stopsArrow(beyond) && !isInsideSolid(spot, 0.6);
  });

  if (tree === undefined) {
    throw new Error("No tree of the map has free ground around it.");
  }

  return { tree, spot: pointAhead(tree, Math.PI, meters) };
}

describe("a tree on the way", () => {
  const { tree, spot } = behindTree(4);
  const hidden = standAt("enemy-0", "cashew", pointAhead(tree, 0, 1.6), SEALED);

  test("hides who has a seal from the crystals", () => {
    const events = press(meet([hidden], spot), "dash", 1.6, { target: tree });

    expect(foesOf(events, "starCrystal")).toEqual([]);
  });

  test("stops the light of the eclipse, in the match and on the ground", () => {
    const fight = meet([hidden], { ...spot, ...FULL });
    const reach = reachOfSkill(playerOf(fight), "skySword", { ...STANDING, target: tree }, [
      hidden,
    ]);
    const events = press(fight, "skySword", TOTAL_ECLIPSE.seconds + 0.1, { target: tree });

    expect(events.filter((event) => event.kind === "landed").length).toBeGreaterThan(0);
    expect(events.filter(({ kind }) => kind === "hit")).toEqual([]);
    expect(reach.foes).toEqual([]);
    expect(metersBetween(spot, reach.to)).toBeLessThan(4);
  });

  test("ends the umbral step before it", () => {
    const close = pointAhead(tree, Math.PI, 2);
    const fight = meet([], close);

    press(fight, "parry", UMBRAL_STEP.seconds, { walk: { x: 0, z: 1 } });

    expect(playerOf(fight).z).toBeLessThan(tree.z);
    expect(isInsideSolid(playerOf(fight), 0.3)).toBe(false);
  });
});

describe("the umbral step", () => {
  test("goes to where she walks, through everybody, and the slide itself hurts nobody", () => {
    const fight = meet([stand(2)]);
    const events = press(fight, "parry", UMBRAL_STEP.slidesFor + 0.02, { walk: { x: 0, z: 1 } });

    expect(metersBetween(HERE, playerOf(fight))).toBeCloseTo(UMBRAL_STEP.meters, 1);
    expect(events.filter(({ kind }) => kind === "hit")).toEqual([]);
  });

  test("without a direction it backs away from the aim, and still looks at it", () => {
    const fight = meet([]);

    press(fight, "parry", UMBRAL_STEP.slidesFor + 0.02, { target: pointAhead(HERE, 0, 5) });

    expect(playerOf(fight).z).toBeCloseTo(HERE.z - UMBRAL_STEP.meters, 1);
    expect(playerOf(fight).heading).toBeCloseTo(0);
  });

  test("protects only its first 0.18 seconds", () => {
    const fight = meet([]);

    press(fight, "parry", UMBRAL_STEP.safeSeconds - 0.02);
    expect(playerOf(fight).safeSteps).toBeGreaterThan(0);

    run(fight, 0.03);
    expect(playerOf(fight)).toMatchObject({ safeSteps: 0, action: { kind: "umbralStep" } });
  });
});

describe("the total eclipse", () => {
  const { damage, burstDamage, pulses, firesAt, seconds } = TOTAL_ECLIPSE;

  test("goes through everybody in line, with six pulses for each one", () => {
    const fight = meet([stand(5), stand(9, {}, 0, "enemy-1"), stand(6, {}, 5, "enemy-2")], FULL);
    const events = press(fight, "skySword", seconds + 0.1);

    expect(foesOf(events, "eclipseBeam").filter((foe) => foe === "enemy-0")).toHaveLength(pulses);
    expect(foesOf(events, "eclipseBeam").filter((foe) => foe === "enemy-1")).toHaveLength(pulses);
    expect(foesOf(events, "eclipseBeam")).not.toContain("enemy-2");
    expect(hitsOf(events, "eclipseBurst")).toEqual([]);
    expect(enemyOf(fight).health).toBe(ENEMIES.stoneCashew.health - pulses * damage);
  });

  test("breaks each seal once, even when its owner leaves the light", () => {
    const fight = meet([stand(5, SEALED), stand(8, SEALED, 0, "enemy-1")], FULL);

    press(fight, "skySword", firesAt + 0.05);
    expect(enemyOf(fight).seal?.kind).toBe("eclipse");

    carry(fight, "enemy-0", 6);

    const events = run(fight, seconds - firesAt);

    expect(foesOf(events, "eclipseBurst").toSorted()).toEqual(["enemy-0", "enemy-1"]);
    expect(hitsOf(events, "eclipseBurst").map((hit) => hit.damage)).toEqual([
      burstDamage,
      burstDamage,
    ]);
    expect(foesOf(events, "eclipseBeam")).not.toContain("enemy-0");
    expect(enemyOf(fight, "enemy-1").seal).toBeNull();
  });

  test("follows the aim until the light leaves, and then no more", () => {
    const fight = meet([], FULL);
    const east = { target: pointAhead(HERE, Math.PI / 2, 6) };
    const west = { target: pointAhead(HERE, -Math.PI / 2, 6) };

    press(fight, "skySword", 0.1, { target: pointAhead(HERE, 0, 6) });
    fight.wish("ana", { ...STANDING, ...east });
    run(fight, firesAt - 0.1);

    const locked = playerOf(fight).heading;

    expect(locked).toBeGreaterThan(1.4);

    fight.wish("ana", { ...STANDING, ...west });
    run(fight, 1);
    expect(playerOf(fight).heading).toBe(locked);
  });

  test("still breaks the seals when she falls in the middle of it", () => {
    const fight = meet([stand(5, SEALED)], FULL);

    press(fight, "skySword", firesAt + 0.05);
    fight.players.set("ana", {
      ...playerOf(fight),
      health: 0,
      action: { kind: "fallen", steps: 0 },
    });

    const events = run(fight, 1);

    expect(hitsOf(events, "eclipseBeam")).toEqual([]);
    expect(hitsOf(events, "eclipseBurst")).toHaveLength(1);
  });
});

test("time makes the eclipse ready in 45 seconds, and no blow does it sooner", () => {
  const fight = meet([stand(4)]);

  press(fight, "swing", 1);
  expect(playerOf(fight).power).toBe(stepsIn(1));

  const events = run(fight, 44);

  expect(hasFullPower(playerOf(fight))).toBe(true);
  expect(events.filter(({ kind }) => kind === "powerFull")).toHaveLength(1);
});

test("the seal, the crystals, the step and the eclipse go one after the other", () => {
  const fight = meet([stand(6)], FULL);
  const target = enemyOf(fight);
  const events = [
    ...press(fight, "whirlwind", 0.5, { target }),
    ...press(fight, "dash", CONSTELLATION.restsAt + 0.05, { target }),
    ...press(fight, "parry", UMBRAL_STEP.restsAt + 0.05, { target }),
    ...press(fight, "skySword", TOTAL_ECLIPSE.seconds + 0.1, { target }),
  ];

  expect(foesOf(events, "starCrystal")).toHaveLength(CONSTELLATION.crystals);
  expect(foesOf(events, "eclipseBeam")).toHaveLength(TOTAL_ECLIPSE.pulses);
  expect(foesOf(events, "eclipseBurst")).toEqual(["enemy-0"]);
});
