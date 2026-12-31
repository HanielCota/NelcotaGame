import { expect, test } from "bun:test";

import { Group } from "three";

import { restWhileHidden } from "./rest-while-hidden";

test("what is hidden is not placed again, and its parts are in the right place when it returns", () => {
  const [world, body, hand] = [new Group(), restWhileHidden(new Group()), new Group()];
  const place = (): number => hand.matrixWorld.elements[12];

  world.add(body);
  body.add(hand);
  hand.position.x = 1;
  world.updateMatrixWorld();
  expect(place()).toBe(1);

  body.visible = false;
  body.position.x = 10;
  world.updateMatrixWorld();
  expect(place()).toBe(1);

  body.visible = true;
  world.updateMatrixWorld();
  expect(place()).toBe(11);
});
