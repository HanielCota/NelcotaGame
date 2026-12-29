import { expect, test } from "bun:test";

import { PLACES, pointAhead, WALK_RADIUS } from "@nelcota/game";

import { Exploration, SIGHT_METERS } from "./exploration";

test("a new match knows nothing of the map", () => {
  const exploration = new Exploration();

  expect(exploration.share).toBe(0);
  expect(exploration.isKnown(PLACES.ranch)).toBe(false);
});

test("who walks gets to know what is around, and nothing farther", () => {
  const exploration = new Exploration();

  expect(exploration.visit(PLACES.ranch)).toBe(true);
  expect(exploration.isKnown(PLACES.ranch)).toBe(true);
  expect(exploration.isKnown(pointAhead(PLACES.ranch, Math.PI, SIGHT_METERS - 2))).toBe(true);
  expect(exploration.isKnown(pointAhead(PLACES.ranch, Math.PI, SIGHT_METERS + 2))).toBe(false);
  expect(exploration.isKnown(PLACES.quarry)).toBe(false);
});

test("a place stays known after somebody leaves it, and has nothing new the second time", () => {
  const exploration = new Exploration();

  exploration.visit(PLACES.ranch);
  exploration.visit(PLACES.quarry);

  expect(exploration.isKnown(PLACES.ranch)).toBe(true);
  expect(exploration.visit(PLACES.ranch)).toBe(false);
});

test("who walks over everything knows the whole map", () => {
  const exploration = new Exploration();

  for (let x = -WALK_RADIUS; x <= WALK_RADIUS; x += 4) {
    for (let z = -WALK_RADIUS; z <= WALK_RADIUS; z += 4) {
      exploration.visit({ x, z });
    }
  }

  expect(exploration.share).toBe(1);
});
