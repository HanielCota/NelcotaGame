import { expect, test } from "bun:test";

import { Group, Mesh } from "three";

import { whileShownToAnyLens } from "./whole-view";

function createWorld() {
  const world = new Group();
  const [far, hidden, always] = [new Mesh(), new Mesh(), new Mesh()];

  hidden.visible = false;
  always.frustumCulled = false;
  world.add(far, hidden, always);

  const look = (): boolean[][] =>
    world.children.map(({ visible, frustumCulled }) => [visible, frustumCulled]);

  return { world, look };
}

const USUAL = [
  [true, true],
  [false, true],
  [true, false],
];

test("the graphics card also prepares what is far or hidden, and then all is as before", async () => {
  const { world, look } = createWorld();
  const seen: boolean[][] = [];

  await whileShownToAnyLens(world, () => {
    seen.push(...look());

    return Promise.resolve();
  });

  expect(seen).toEqual(USUAL.map(() => [true, false]));
  expect(look()).toEqual(USUAL);
});

test("all is as before also when the graphics card fails", async () => {
  const { world, look } = createWorld();

  await expect(whileShownToAnyLens(world, () => Promise.reject(new Error("lost")))).rejects.toThrow(
    "lost",
  );
  expect(look()).toEqual(USUAL);
});
