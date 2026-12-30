import { expect, test } from "bun:test";

import { BoxGeometry, Group, Matrix4, Mesh, type Object3D, Vector3 } from "three";
import { MeshBasicNodeMaterial } from "three/webgpu";

import { DRAW_ORDER } from "../draw-order";
import { createInstances } from "../instances";
import { colorHalos, createHalo } from "./halo";
import { createOutlines } from "./outline";
import { createToonPaint } from "./toon";

const HERE = [new Matrix4()];

function createPart(): Group {
  const geometry = new BoxGeometry();

  return new Group().add(
    createOutlines(geometry, HERE),
    createInstances({ geometry, material: createToonPaint({}) }, HERE),
  );
}

/** A body with a hat that turns with it, and the light lines around both. */
function createBody(): { showHalo: (isShown: boolean) => void; hat: Group; lines: Object3D[] } {
  const body = createPart();
  const hat = createPart();
  const before = new Set<Object3D>();
  const lines: Object3D[] = [];

  body.add(hat);
  body.traverse((part) => before.add(part));

  const showHalo = createHalo(body);

  body.traverse((part) => {
    if (!before.has(part) && part.renderOrder === DRAW_ORDER.halo) {
      lines.push(part);
    }
  });

  return { showHalo, hat, lines };
}

test("goes around the body and what it wears, and comes and goes", () => {
  const { showHalo, lines } = createBody();

  expect(lines).toHaveLength(2);

  showHalo(false);
  expect(lines.map(({ visible }) => visible)).toEqual([false, false]);

  showHalo(true);
  expect(lines.map(({ visible }) => visible)).toEqual([true, true]);
});

function brightnessOf(line: Object3D | undefined): number {
  if (!(line instanceof Mesh) || !(line.material instanceof MeshBasicNodeMaterial)) {
    throw new Error("The light line has no paint.");
  }

  return line.material.color.getHSL({ h: 0, s: 0, l: 0 }).l;
}

test("is bright around who an attack reaches, and darker around who it does not", () => {
  const { lines } = createBody();

  colorHalos(false);

  const far = brightnessOf(lines[0]);

  colorHalos(true);
  expect(brightnessOf(lines[0])).toBeGreaterThan(far * 2);
});

test("follows a part that moves", () => {
  const { hat, lines } = createBody();

  hat.position.set(0, 2, 0);

  const heights = lines.map((line) => line.getWorldPosition(new Vector3()).y);

  expect(heights.toSorted((one, other) => one - other)).toEqual([0, 2]);
});
