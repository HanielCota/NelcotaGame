import { expect, test } from "bun:test";

import { InterleavedBuffer, InterleavedBufferAttribute, SkinnedMesh } from "three";

import { createStormHair } from "./storm-hair";

test("Raizen shares a WebGPU float mask that keeps the normalized hair weights of the model", () => {
  const body = new SkinnedMesh();
  const bytes = new InterleavedBuffer(new Uint8Array([12, 0, 8, 128, 2, 255]), 2);

  body.geometry.setAttribute("_hair", new InterleavedBufferAttribute(bytes, 1, 1, true));
  createStormHair("stormRunner", [body]);

  const mask = body.geometry.getAttribute("_hair");

  expect(mask.array).toBeInstanceOf(Float32Array);
  expect(mask.itemSize).toBe(1);
  expect(mask.count).toBe(3);
  expect(mask.getX(0)).toBe(0);
  expect(mask.getX(1)).toBeCloseTo(128 / 255, 6);
  expect(mask.getX(2)).toBe(1);

  createStormHair("stormRunner", [body.clone()]);
  expect(body.geometry.getAttribute("_hair")).toBe(mask);
});
