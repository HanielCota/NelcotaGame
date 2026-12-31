import { describe, expect, test } from "bun:test";

import { pointAhead } from "../../geometry/shapes";
import { ARROWS } from "../bow/arrow-kinds";
import { enemyOf, HERE, hitsOf, hold, press, run, stand } from "../eclipse/test-mage";
import { NO_LEVELS } from "../upgrades";
import { BLAZE } from "./blaze";
import { FLAME_LANE, SPARK } from "./bonfire-skills";
import { LAVA_METEOR } from "./lava-meteor";
import { eventsOf, FULL, gather, personOf } from "./test-bonfire";

const AT_ONCE = 0.4;
const BLAZE_DROPS = BLAZE.seconds / BLAZE.secondsPerDrop;

describe("the sparks", () => {
  test("only the third one is stronger, and it leaves a fire that hurts by itself", () => {
    const fight = gather([stand(4)]);
    const events = hold(fight, SPARK.seconds * 3, { target: enemyOf(fight) });
    const drops = hitsOf(run(fight, BLAZE.seconds + 0.5), "blaze");

    expect(hitsOf(events, "spark").map(({ damage }) => damage)).toEqual([
      ARROWS.spark.damage,
      ARROWS.spark.damage,
    ]);
    expect(hitsOf(events, "strongSpark")).toHaveLength(1);
    expect(hitsOf(events, "blaze").length + drops.length).toBeGreaterThanOrEqual(BLAZE_DROPS - 1);
    expect(new Set(drops.map(({ who }) => who))).toEqual(new Set(["ana"]));
    expect(new Set(drops.map(({ damage }) => damage))).toEqual(new Set([BLAZE.damage]));
    expect(enemyOf(fight).blazeSteps).toBe(0);
  });

  test("she walks while she throws them", () => {
    const fight = gather([stand(8)]);
    const { x } = personOf(fight, "ana");

    hold(fight, 1, { walk: { x: 1, z: 0 }, target: enemyOf(fight) });

    expect(personOf(fight, "ana").x).toBeGreaterThan(x + 1);
  });
});

describe("the tongue of fire", () => {
  test("hurts everybody on its way, and nobody beside it or past its end", () => {
    const fight = gather([
      stand(3, {}, 0, "near"),
      stand(8, {}, 0, "far"),
      stand(5, {}, 4, "beside"),
      stand(FLAME_LANE.meters + 3, {}, 0, "past"),
    ]);
    const hits = hitsOf(press(fight, "dash", AT_ONCE), "flameLane");

    expect(hits.map(({ foe }) => foe).toSorted()).toEqual(["far", "near"]);
    expect(hits.every(({ damage }) => damage === FLAME_LANE.damage)).toBe(true);
    expect(enemyOf(fight, "near").blazeSteps).toBeGreaterThan(0);
    expect(enemyOf(fight, "beside").blazeSteps).toBe(0);
  });

  test.each([
    ["her own fire", { blazeSteps: 100, blazeBy: "ana" }],
    ["the fire of a friend", { blazeSteps: 100, blazeBy: "bia" }],
    ["the fire of the abyss", { burnSteps: 100, burntBy: "bia" }],
  ])("hurts more who already has %s", (_, burning) => {
    const fight = gather([stand(3, burning)]);
    const [hit] = hitsOf(press(fight, "dash", AT_ONCE), "flameLane");

    expect(hit?.damage).toBe(FLAME_LANE.damageOnFire);
  });
});

describe("the meteor of lava", () => {
  const LANDS = 0.4 + LAVA_METEOR.landsAt + 0.05;
  const target = pointAhead(HERE, 0, 6);

  test("waits for the whole power, and spends it", () => {
    const early = gather([stand(6)], { power: FULL.power - 1 });
    const ready = gather([stand(6)], FULL);

    expect(hitsOf(press(early, "skySword", LANDS, { target }), "lavaMeteor")).toEqual([]);
    expect(hitsOf(press(ready, "skySword", LANDS, { target }), "lavaMeteor")).toHaveLength(1);
    expect(personOf(ready, "ana").power).toBeLessThan(FULL.power);
  });

  test("hurts more under the rock than at its edge, and nobody outside", () => {
    const fight = gather(
      [stand(6, {}, 0, "under"), stand(6, {}, 4.2, "edge"), stand(6, {}, 9, "out")],
      FULL,
    );
    const hits = hitsOf(press(fight, "skySword", LANDS, { target }), "lavaMeteor");
    const damages = new Map(hits.map(({ foe, damage }) => [foe, damage]));

    expect(damages.get("under")).toBe(LAVA_METEOR.coreDamage);
    expect(damages.get("edge")).toBeLessThan(LAVA_METEOR.coreDamage);
    expect(damages.get("edge")).toBeGreaterThanOrEqual(LAVA_METEOR.edgeDamage);
    expect(damages.has("out")).toBe(false);
  });

  test("leaves lava that hurts who stays in it, until it turns to stone", () => {
    const fight = gather([stand(6)], FULL);
    const events = press(fight, "skySword", 8, { target });
    const drops = hitsOf(events, "lava");

    expect(drops).toHaveLength(LAVA_METEOR.drops);
    expect(drops.every(({ damage }) => damage === LAVA_METEOR.lavaDamage)).toBe(true);
    expect(fight.called.lavaMeteors).toEqual([]);
  });

  test("never falls farther than it can, nor hurts a friend under it", () => {
    const fight = gather([], FULL, { bia: pointAhead(HERE, 0, 6) });
    const events = press(fight, "skySword", LANDS, { target });

    expect(eventsOf(events, "landed").some(({ strike }) => strike === "lavaMeteor")).toBe(true);
    expect(eventsOf(events, "hurt")).toEqual([]);
    expect(personOf(fight, "bia").health).toBe(100);
  });

  test("a better one hurts more, and its lava too", () => {
    const fight = gather([stand(6)], { ...FULL, levels: { ...NO_LEVELS, skySword: 5 } });
    const events = press(fight, "skySword", 2, { target });

    expect(hitsOf(events, "lavaMeteor")[0]?.damage).toBe(LAVA_METEOR.coreDamage * 1.5);
    expect(hitsOf(events, "lava")[0]?.damage).toBe(LAVA_METEOR.lavaDamage * 1.5);
  });
});
