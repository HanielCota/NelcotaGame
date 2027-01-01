import { describe, expect, test } from "bun:test";

import { NO_LEVELS } from "../combat/upgrades";
import type { HeroKind } from "../players/hero";
import { damagePerSecond } from "./damage-race";

/** All of them have the whole health, and none takes care of the others. */
const LEVEL = [
  "swordswoman",
  "iceArcher",
  "vampireMaid",
  "paperAngel",
  "leafSwordsman",
] as const satisfies readonly HeroKind[];

/** As long as a last boss, so that a strongest move that starts ready does not decide the race. */
const SECONDS = 120;

/** One health of a boss has to be right for everybody. */
const LEAST_SHARE = 0.85;
const MOST_SHARE = 1.15;

/** He has less health than them, so he has to hurt more. But not so much that bosses end early. */
const LEAST_MORE = 1.1;
const MOST_MORE = 1.3;

const race = (hero: HeroKind): number =>
  damagePerSecond({ hero, seconds: SECONDS, levels: NO_LEVELS, taken: [] });

describe("the damage of a hero beside the one of the others", () => {
  const damages = LEVEL.map(race);
  const usual = damages.reduce((sum, damage) => sum + damage, 0) / damages.length;

  test.each(LEVEL.map((hero, index) => [hero, damages[index] ?? 0] as const))(
    "%s hurts about as much as the usual",
    (_, damage) => {
      expect(damage / usual).toBeGreaterThan(LEAST_SHARE);
      expect(damage / usual).toBeLessThan(MOST_SHARE);
    },
  );

  test("the runner of the storm hurts a little more, because he falls sooner", () => {
    const runner = race("stormRunner");

    expect(runner / usual).toBeGreaterThan(LEAST_MORE);
    expect(runner / usual).toBeLessThan(MOST_MORE);
  });
});
