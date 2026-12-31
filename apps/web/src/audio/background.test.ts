import { expect, test } from "bun:test";

import { LANDS, PLACES } from "@nelcota/game";

import { chooseAmbience, chooseMusic } from "./background";
import type { HeardMatch } from "./cue";
import { createHeardMatch } from "./heard-match-sample";

/** The Rainha Maturi is awake, and somebody stands this far from her place. */
function createFight(meters: number): HeardMatch {
  const calm = createHeardMatch();
  const queen = calm.enemies.find(({ kind }) => kind === "queenNut");

  if (queen === undefined) {
    throw new Error("The match has no queen.");
  }

  return {
    ...calm,
    player: { ...calm.player, x: queen.home.x + meters, z: queen.home.z },
    enemies: calm.enemies.map((enemy) =>
      enemy === queen ? { ...enemy, action: { kind: "chase", steps: 1 } } : enemy,
    ),
  };
}

test("the music of the bosses plays only for who is in the fight", () => {
  expect(chooseMusic(createHeardMatch())).toBe("theme");
  expect(chooseMusic(createFight(5))).toBe("boss");
  expect(chooseMusic(createFight(40))).toBe("theme");
});

test("the last boss of the last phase leaves room for the tune of the victory, and the others do not", () => {
  const end = createHeardMatch({ phase: 5, defeatedBosses: ["fireSerpent"] });
  const rest = createHeardMatch({ phase: 3, defeatedBosses: ["kingCashew"] });

  expect(chooseMusic(end)).toBeNull();
  expect(chooseMusic(rest)).toBe("theme");
});

test("each place has its own background", () => {
  expect(chooseAmbience(PLACES.ranch)).toBe("farm");
  expect(chooseAmbience(PLACES.lagoon)).toBe("water");
  expect(chooseAmbience(PLACES.marsh)).toBe("water");
  expect(chooseAmbience(PLACES.stoneCircle)).toBe("stones");
});

test("the other lands have their own water and their own silence", () => {
  const { beach, backlands } = LANDS;

  expect(chooseAmbience({ ...beach.places.lagoon, z: -32 })).toBe("water"); // on the pier
  expect(chooseAmbience(beach.places.ranch)).toBe("farm");
  expect(chooseAmbience(beach.places.stoneCircle)).toBe("farm");
  expect(chooseAmbience(backlands.places.lagoon)).toBe("water");
  expect(chooseAmbience(backlands.places.stoneCircle)).toBe("stones");
});
