import { expect, test } from "bun:test";

import { AIMED_SKILLS } from "../combat/aiming/skill-reach";
import { HEROES } from "../players/hero";
import { placePlayer } from "../players/player";
import { HERO_COMBAT } from "./hero-combat";
import { HERO_STATS } from "./hero-stats";

test.each(HEROES)("%s starts with full bars and has moves for every button and preview", (hero) => {
  const player = placePlayer({ x: 0, z: 0 }, { hero });
  const { moves, paths } = HERO_COMBAT[hero];
  const wants = new Set(moves.map(({ want }) => want));

  expect(player.health).toBe(HERO_STATS[hero].health);
  expect(player.stamina).toBe(HERO_STATS[hero].stamina);
  expect(HERO_STATS[hero].power).toBeGreaterThan(0);

  for (const move of ["swing", "whirlwind", "dash", "parry", "skySword"] as const) {
    expect(wants.has(move)).toBe(true);
  }

  for (const move of AIMED_SKILLS) {
    expect(typeof paths[move]).toBe("function");
  }
});
