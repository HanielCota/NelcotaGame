import { describe, expect, test } from "bun:test";

import type { Enemy } from "../../enemies/enemy";
import type { Fight } from "../../fight";
import { metersBetween } from "../../geometry/shapes";
import { placePlayer } from "../../players/player";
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
import { cashewAt, keep } from "../engraving/test-niri";
import type { StrikeKind } from "../strikes";
import type { LeafStage } from "./leaf-form";
import { FINAL_CUT, FLASH_STEP, SENTENCE } from "./leaf-skills";
import { FULL, meetCaetano, REST, SOUTH, transformed } from "./test-caetano";

const NEAR = { x: HERE.x, z: HERE.z + 1.8 };

function stageIn(fight: Fight): LeafStage | undefined {
  return playerOf(fight).form?.stage;
}

function damages(events: Parameters<typeof hitsOf>[0], strike: StrikeKind): number[] {
  return hitsOf(events, strike).map(({ damage }) => Math.round(damage));
}

function tough(x: number, z: number, more: Partial<Enemy> = {}, id = "enemy-0"): Enemy {
  return cashewAt(x, z, { ...REST, health: 5000, ...more }, id);
}

describe("the katana", () => {
  test("cuts 12, 14, 16 and 24, and starts again", () => {
    const fight = meetCaetano([standAt("enemy-0", "stoneCashew", NEAR, { ...REST, health: 9000 })]);
    const cuts = hold(fight, 1.9, { target: NEAR });

    expect(damages(cuts, "nobleCut")).toEqual([12, 14, 16, 12]);
    expect(damages(cuts, "nobleFinish")).toEqual([24]);
  });

  test("the white ray goes through everybody for 15 meters", () => {
    const fight = meetCaetano([
      tough(HERE.x, HERE.z + 4),
      tough(HERE.x, HERE.z + 12, {}, "enemy-1"),
      tough(HERE.x + 4, HERE.z + 4, {}, "enemy-2"),
    ]);
    const ray = press(fight, "whirlwind", 0.7, { target: SOUTH });

    expect(foesOf(ray, "whiteRay")).toEqual(["enemy-0", "enemy-1"]);
    expect(damages(ray, "whiteRay")).toEqual([45, 45]);
    expect(playerOf(fight).waits.whirlwind).toBeGreaterThan(200);
  });

  test("the prison holds a common enemy for 3 seconds, and only slows a boss", () => {
    const fight = meetCaetano([
      tough(SOUTH.x, SOUTH.z),
      standAt("enemy-1", "stoneCashew", { x: SOUTH.x + 1, z: SOUTH.z }, REST),
    ]);

    press(fight, "dash", 0.5, { target: SOUTH });

    expect(enemyOf(fight).action).toMatchObject({ kind: "dizzy", seconds: 3 });
    expect(enemyOf(fight, "enemy-1").action.kind).toBe("rest");
    expect(enemyOf(fight, "enemy-1").slowSteps).toBeGreaterThan(100);
  });

  test("the fast step stops where he points, and has three charges", () => {
    const fight = meetCaetano([]);
    const target = { x: HERE.x + 5, z: HERE.z };

    press(fight, "parry", 0.3, { target });
    expect(metersBetween(playerOf(fight), target)).toBeLessThan(0.3);

    press(fight, "parry", 0.3, { target: { x: HERE.x - 20, z: HERE.z } });
    expect(playerOf(fight).x).toBeCloseTo(target.x - FLASH_STEP.meters, 0);

    press(fight, "parry", 0.3, { target });
    expect(playerOf(fight).form?.flashes).toBe(0);

    const { x, z } = playerOf(fight);

    press(fight, "parry", 0.3, { target: HERE });
    expect(playerOf(fight)).toMatchObject({ x, z });

    run(fight, 12.2);
    expect(playerOf(fight).form?.flashes).toBe(3);
  });
});

describe("the leaves", () => {
  test("the blade breaks into leaves, and each stage keeps its own waits", () => {
    const fight = meetCaetano([]);

    press(fight, "dash", 0.7, { target: SOUTH });
    press(fight, "form", 0.8);
    expect(stageIn(fight)).toBe("leaves");
    expect(playerOf(fight).waits.dash).toBe(0);

    run(fight, 2);
    press(fight, "form", 0.8);
    expect(stageIn(fight)).toBe("katana");
    expect(playerOf(fight).waits.dash).toBeGreaterThan(300);
  });

  test("the waves hurt 18 and go through", () => {
    const fight = meetCaetano(
      [tough(SOUTH.x, SOUTH.z), tough(SOUTH.x, SOUTH.z + 3, {}, "enemy-1")],
      { form: { stage: "leaves" } },
    );
    const waves = keep(fight, 0.8, { wants: ["swing"], target: SOUTH });

    expect(damages(waves, "leafWave")).toEqual([18, 18]);
  });

  test("one press sends them after the pointer, and another one calls them back", () => {
    const fight = meetCaetano([tough(SOUTH.x, SOUTH.z)], { form: { stage: "leaves" } });
    const swarm = keep(fight, 1.5, { wants: ["whirlwind"], target: SOUTH });

    expect(damages(swarm, "leafSwarm").length).toBeGreaterThan(4);
    expect(new Set(damages(swarm, "leafSwarm"))).toEqual(new Set([7]));
    expect(playerOf(fight).stamina).toBeLessThan(125);

    press(fight, "whirlwind", 0.5, { target: SOUTH });
    expect(playerOf(fight).action.kind).toBe("free");
  });

  test("the leaves come back by themselves when he is tired", () => {
    const fight = meetCaetano([], { form: { stage: "leaves" } });

    keep(fight, 9, { wants: ["whirlwind"], target: SOUTH });

    expect(playerOf(fight).action.kind).toBe("free");
  });

  test("the blue blast hurts 65 inside 5 meters", () => {
    const fight = meetCaetano(
      [tough(SOUTH.x + 4, SOUTH.z), tough(SOUTH.x + 8, SOUTH.z, {}, "enemy-1")],
      { form: { stage: "leaves" } },
    );

    expect(hitsOf(press(fight, "dash", 0.5, { target: SOUTH }), "celestialBlast")).toMatchObject([
      { foe: "enemy-0", damage: 65 },
    ]);
  });
});

describe("the garden", () => {
  test("opens with the energy full, lasts 25 seconds and gives the katana back", () => {
    const fight = meetCaetano([], FULL);

    press(fight, "skySword", 2.1);
    expect(stageIn(fight)).toBe("garden");
    run(fight, 24);
    expect(stageIn(fight)).toBe("garden");
    run(fight, 1);
    expect(stageIn(fight)).toBe("katana");
    expect(playerOf(fight).power).toBe(0);
  });

  test("does not open before the energy is full", () => {
    const fight = meetCaetano([], { power: 100 });

    press(fight, "skySword", 2.1);

    expect(stageIn(fight)).toBe("katana");
  });

  test("hurts 40% more, and waits half of the time", () => {
    const fight = meetCaetano([tough(SOUTH.x, SOUTH.z)], transformed("garden"));
    const wave = press(fight, "swing", 0.4, { target: SOUTH });

    expect(damages(wave, "seaWave")).toEqual([49]);

    press(fight, "dash", 0.05, { target: SOUTH });
    expect(playerOf(fight).waits.dash).toBeLessThan(3.6 * 60);
  });

  test("the sphere pulls who is around and cuts ten times", () => {
    const fight = meetCaetano([tough(SOUTH.x + 3.6, SOUTH.z)], transformed("garden"));
    const cuts = press(fight, "dash", 3, { target: SOUTH });

    expect(damages(cuts, "extermination").length).toBeGreaterThanOrEqual(8);
    expect(metersBetween(enemyOf(fight), SOUTH)).toBeLessThan(2);
  });

  test("the execution cuts twice from behind", () => {
    const fight = meetCaetano([tough(SOUTH.x, SOUTH.z)], transformed("garden"));
    const cuts = press(fight, "parry", 0.6, { target: SOUTH });

    expect(damages(cuts, "execution")).toEqual([56, 56]);
    expect(playerOf(fight).z).toBeGreaterThan(SOUTH.z);
    expect(Math.abs(playerOf(fight).heading)).toBeGreaterThan(3);
  });
});

describe("the arena", () => {
  test("opens once, and gives at least 12 seconds", () => {
    const fight = meetCaetano([], transformed("garden", 5));

    press(fight, "form", 1);

    expect(playerOf(fight).form).toMatchObject({ stage: "arena" });
    expect(playerOf(fight).form?.steps).toBeGreaterThan(11 * 60);
  });

  test("he dances to the sword that he points at", () => {
    const fight = meetCaetano([], transformed("arena"));
    const sword = { x: HERE.x, z: HERE.z + 8 };

    press(fight, "parry", 0.3, { target: sword });

    expect(metersBetween(playerOf(fight), sword)).toBeLessThan(0.6);
  });

  test("the conjured sword and the four swords", () => {
    const fight = meetCaetano([tough(NEAR.x, NEAR.z)], transformed("arena"));

    expect(damages(press(fight, "whirlwind", 0.4, { target: NEAR }), "conjuredCut")).toEqual([84]);

    const { x, z } = enemyOf(fight);

    expect(damages(press(fight, "dash", 0.4, { target: { x, z } }), "crucifixion")).toEqual([84]);
    expect(enemyOf(fight).action).toMatchObject({ kind: "dizzy", seconds: 2 });
  });

  test("the sentence is 450, and ends the transformation", () => {
    const fight = meetCaetano([tough(SOUTH.x, SOUTH.z)], transformed("arena"));
    const swords = press(fight, "form", 1.8, { target: SOUTH });
    const total = damages(swords, "sentence").reduce((sum, damage) => sum + damage, 0);

    expect(total).toBe(SENTENCE.swords * SENTENCE.damage);
    expect(playerOf(fight)).toMatchObject({ power: 0, form: { stage: "katana" } });
  });
});

describe("the last sword", () => {
  test("cuts 25 meters, hurts who is around, and is over", () => {
    const fight = meetCaetano(
      [
        tough(HERE.x, HERE.z + 20),
        tough(HERE.x + 6, HERE.z + 20, {}, "enemy-1"),
        tough(HERE.x, HERE.z - 20, {}, "enemy-2"),
      ],
      transformed("emperor", 6),
    );
    const cut = press(fight, "swing", 1.2, { target: SOUTH });

    expect(hitsOf(cut, "finalCut")).toMatchObject([
      { foe: "enemy-0", damage: FINAL_CUT.damage },
      { foe: "enemy-1", damage: FINAL_CUT.aroundDamage },
    ]);
    expect(enemyOf(fight).action.kind).toBe("dizzy");
    expect(playerOf(fight)).toMatchObject({ power: 0, form: { stage: "katana" } });
  });

  test("hurts a boss 20% more, and stops even a boss", () => {
    const boss = standAt("enemy-0", "stoneCashew", SOUTH, { ...REST, health: 9000 });
    const fight = meetCaetano([boss], transformed("emperor", 6));

    expect(damages(press(fight, "skySword", 1.2, { target: SOUTH }), "finalCut")).toEqual([720]);
    expect(enemyOf(fight).action.kind).toBe("dizzy");
  });

  test("falls by itself after 8 seconds", () => {
    const fight = meetCaetano([], transformed("garden"));

    press(fight, "skySword", 1.6);
    expect(stageIn(fight)).toBe("emperor");
    expect(landingsOf(run(fight, 7), "finalCut")).toEqual([]);
    expect(landingsOf(run(fight, 2), "finalCut")).toHaveLength(1);
    expect(stageIn(fight)).toBe("katana");
  });
});

test("who falls in the middle of a transformation loses it", () => {
  const fight = meetCaetano([], { ...transformed("garden"), action: { kind: "fallen", steps: 0 } });

  run(fight, 0.1);

  expect(playerOf(fight)).toMatchObject({ power: 0, form: { stage: "katana" } });
});

test("nobody else has a form", () => {
  expect(placePlayer(HERE, { hero: "swordswoman" }).form).toBeNull();
});
