import { describe, expect, test } from "bun:test";

import { NO_GIFTS } from "../blessings/blessings";
import { ROSTERS } from "../enemies/bosses";
import { type BossKind, ENEMIES } from "../enemies/traits";
import { Fight } from "../fight";
import { distanceToLines, traceLine } from "../geometry/line";
import {
  distanceToArea,
  type GroundPoint,
  metersBetween,
  type Placement,
  pointAhead,
} from "../geometry/shapes";
import { BACKLANDS_GROUND } from "../map/lands/backlands-ground";
import { BEACH_GROUND } from "../map/lands/beach-ground";
import { landOf } from "../map/lands/lands";
import { MEADOW_GROUND } from "../map/lands/meadow";
import { terrainAt } from "../map/terrain";
import type { MatchEvent } from "../match-event";
import { hasFloor } from "../movement/floor";
import { isInsideSolid } from "../movement/solids";
import { type Phase, PHASE_LOST_SECONDS, PHASES } from "../phase";
import { STANDING } from "../players/command";
import { HEROES, type HeroKind } from "../players/hero";
import { placePlayer } from "../players/player";
import { STEPS_PER_SECOND, stepsIn } from "../time";
import { BARK } from "./bound-trees";

const BOSS = "queenNut";

const DOWN = { health: 0, action: { kind: "fallen", steps: 0 } } as const;

function treeOf(fight: Fight): Placement {
  const place = landOf(fight.progress.phase).boundTrees[BOSS];

  if (place === undefined) {
    throw new Error("The land has no tree for this boss.");
  }

  return place;
}

/** Somebody who only attacks, right beside the tree of a boss that is not there anymore. */
function standByTree(hero: HeroKind, isBossDefeated = true): Fight {
  const fight = new Fight();
  const tree = treeOf(fight);
  const place = pointAhead(tree, 0, 2);

  fight.players.set("ana", { ...placePlayer(place, { hero }), heading: Math.PI });
  fight.progress.defeatedBosses = isBossDefeated ? [BOSS] : [];

  for (const enemy of fight.enemies) {
    Object.assign(enemy, enemy.kind === BOSS ? { action: { kind: "gone", steps: 0 } } : {});
  }

  return fight;
}

function hit(fight: Fight, seconds: number): MatchEvent[] {
  const { x, z } = treeOf(fight);
  const events: MatchEvent[] = [];

  for (let step = 0; step < stepsIn(seconds); step += 1) {
    fight.wish("ana", { ...STANDING, target: { x, z }, wants: ["swing"] });
    events.push(...fight.step());
  }

  return events;
}

function barkOf(fight: Fight): number | undefined {
  return fight.readSurroundings().trees.find(({ boss }) => boss === BOSS)?.bark;
}

/** Hits it until it breaks, and tells for how long. Gives up after 10 seconds. */
function breakBark(fight: Fight): number {
  let steps = 0;

  while (barkOf(fight) !== 0 && steps < stepsIn(10)) {
    hit(fight, 1 / STEPS_PER_SECOND);
    steps += 1;
  }

  return steps / STEPS_PER_SECOND;
}

describe("the bark of a bound tree", () => {
  test("only shines while its boss lives", () => {
    const fight = standByTree("swordswoman", false);
    const struck = hit(fight, 3).filter((event) => event.kind === "barkStruck");

    expect(struck.length).toBeGreaterThan(2);
    expect(struck.every(({ isCracked }) => !isCracked)).toBe(true);
    expect(barkOf(fight)).toBe(stepsIn(BARK.seconds));
  });

  test.each(HEROES)("falls in 3 to 5 seconds to one %s alone", (hero) => {
    const seconds = breakBark(standByTree(hero));

    expect(seconds).toBeGreaterThanOrEqual(3);
    expect(seconds).toBeLessThanOrEqual(5);
  });

  test("cracks a little more with each blow, and breaks only once", () => {
    const fight = standByTree("swordswoman");
    const events = hit(fight, 7);
    const struck = events.filter((event) => event.kind === "barkStruck");

    expect(struck.length).toBeGreaterThanOrEqual(5);
    expect(struck.every(({ isCracked }) => isCracked)).toBe(true);
    expect(events.filter(({ kind }) => kind === "treeFreed")).toHaveLength(1);
  });

  test("gives no coins, no power, no damage and nothing to count", () => {
    const fight = standByTree("swordswoman");

    fight.players.set("ana", {
      ...placePlayer(pointAhead(treeOf(fight), 0, 2)),
      gifts: { ...NO_GIFTS, taken: ["thunder", "embers", "thunder"] },
      heading: Math.PI,
    });

    const events = hit(fight, 6);
    const kinds = new Set(events.map(({ kind }) => kind));

    expect(kinds).toContain("treeFreed");
    expect(kinds).not.toContain("hit");
    expect(kinds).not.toContain("defeated");
    expect(fight.players.get("ana")).toMatchObject({ power: 0, purse: 0 });
  });

  test("comes back with its boss when the phase is lost", () => {
    const fight = standByTree("swordswoman");

    hit(fight, 6);
    expect(barkOf(fight)).toBe(0);

    fight.place("ana", { ...placePlayer({ x: 0, z: 0 }), ...DOWN });
    fight.place("bia", { ...placePlayer({ x: 0, z: 0 }), ...DOWN });
    hit(fight, PHASE_LOST_SECONDS + 0.2);

    expect(fight.readSurroundings()).toMatchObject({ defeatedBosses: [], hope: { losses: 1 } });
    expect(barkOf(fight)).toBe(stepsIn(BARK.seconds));
  });
});

const TRAILS = [MEADOW_GROUND, BEACH_GROUND, BACKLANDS_GROUND].flatMap(({ trails }) =>
  trails.map(traceLine),
);

/** Each mini boss with its tree. Throws when the map forgot one of them. */
function placesOf(phase: Phase): { boss: BossKind; tree: GroundPoint; spot: GroundPoint }[] {
  const { boundTrees, bossSpots } = landOf(phase);

  return ROSTERS[phase].minis.map((boss) => {
    const tree = boundTrees[boss];
    const spot = bossSpots[boss];

    if (tree === undefined || spot === undefined) {
      throw new Error(`The phase ${phase} has no place for "${boss}".`);
    }

    return { boss, tree, spot };
  });
}

describe.each(PHASES)("the trees of the phase %i", (phase) => {
  const { home, orchard } = landOf(phase);
  const places = placesOf(phase);
  const roomAt = (tree: GroundPoint): number =>
    home === null ? 0 : distanceToArea(home, tree.x, tree.z);

  test("stand beside each mini boss, with room for both", () => {
    for (const { boss, tree, spot } of places) {
      const meters = metersBetween(tree, spot);

      expect(meters).toBeGreaterThan(ENEMIES[boss].radius + BARK.radius + 2);
      expect(meters).toBeLessThan(8);
    }
  });

  test("grow on dry and free ground, where somebody can walk around them", () => {
    for (const { tree } of places) {
      expect(terrainAt(tree.x, tree.z).water).toBeGreaterThan(1);
      expect(distanceToLines(TRAILS, tree.x, tree.z)).toBeGreaterThan(0);
      expect(roomAt(tree)).toBeGreaterThan(2);
      expect(orchard.every((other) => metersBetween(tree, other) > 3)).toBe(true);

      for (let turn = 0; turn < 8; turn += 1) {
        const around = pointAhead(tree, (turn * Math.PI) / 4, 1.6);

        expect(hasFloor(around)).toBe(true);
        expect(isInsideSolid(around, 0.4)).toBe(false);
      }
    }
  });
});
