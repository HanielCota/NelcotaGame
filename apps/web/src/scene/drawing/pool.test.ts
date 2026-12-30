import { expect, test } from "bun:test";

import { Group } from "three";

import { NamedPool } from "./pool";

function createPool(ready = 1) {
  const parent = new Group();
  const pool = new NamedPool(parent, () => ({ object: new Group() }), ready);

  function show(...names: string[]): Map<string, Group> {
    const drawn = new Map<string, Group>();

    pool.show(
      names.map((id) => ({ id })),
      ({ object }, { id }) => drawn.set(id, object),
    );

    return drawn;
  }

  return { parent, show };
}

test("who stays keeps the same drawing when somebody before them leaves", () => {
  const { show } = createPool();
  const before = show("ana", "bia").get("bia");

  expect(before).toBeDefined();
  expect(show("bia").get("bia")).toBe(before);
  expect(show("caio", "bia").get("bia")).toBe(before);
});

test("who enters takes the drawing of who left, and nobody sees the ones that are free", () => {
  const { parent, show } = createPool();
  const left = show("ana", "bia").get("ana");

  show("bia");

  expect(parent.children.filter(({ visible }) => visible)).toHaveLength(1);
  expect(show("bia", "caio").get("caio")).toBe(left);
  expect(parent.children).toHaveLength(2);
});

test("the ones that are ready exist before anybody needs them, and the first picture hides them", () => {
  const { parent, show } = createPool(3);

  expect(parent.children.filter(({ visible }) => visible)).toHaveLength(3);

  show();

  expect(parent.children.filter(({ visible }) => visible)).toHaveLength(0);
});
