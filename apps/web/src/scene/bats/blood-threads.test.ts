import { expect, test } from "bun:test";

import type { GroundPoint } from "@nelcota/game";

import { BLOOD_FLIGHT_SECONDS, BloodThreads } from "./blood-threads";

const SHE = { x: 2, z: 3 };

function find(who: string): GroundPoint | null {
  return who === "ana" ? SHE : null;
}

function fed(who: string, count: number): Parameters<BloodThreads["fly"]>[0] {
  const sources = Array.from({ length: count }, (_, index) => ({ x: index, z: 8 }));

  return { kind: "fed", who, health: 5, isOpening: true, sources, ...SHE };
}

test("the threads of one blow arrive together, and only once", () => {
  const threads = new BloodThreads();

  threads.fly(fed("ana", 5));

  expect(threads.show(BLOOD_FLIGHT_SECONDS / 2, find)).toEqual([]);
  expect(threads.object.visible).toBe(true);
  expect(threads.show(BLOOD_FLIGHT_SECONDS / 2, find)).toEqual(["ana"]);
  expect(threads.show(BLOOD_FLIGHT_SECONDS / 2, find)).toEqual([]);

  threads.show(1, find);
  expect(threads.object.visible).toBe(false);
});

test("more blood than there are threads, or somebody who left, breaks nothing", () => {
  const threads = new BloodThreads();

  threads.fly(fed("ana", 300));
  threads.fly(fed("gone", 2));

  expect(threads.show(BLOOD_FLIGHT_SECONDS, find)).toEqual(["ana", "gone"]);
});

// https://www.w3.org/TR/WGSL/#reserved-words
test("no data of the threads has a name that WebGPU reserves, or it draws none of them", () => {
  const names = Object.keys(new BloodThreads().object.geometry.attributes);

  expect(names).toContain("to");
  expect(names).not.toContain("from");
});
