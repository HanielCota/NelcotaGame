import { expect, test } from "bun:test";

import type { AilmentKind } from "@nelcota/game";

import { createAilmentWatch } from "./ended-ailments";

function person(kind: AilmentKind | null) {
  return { id: "ana", x: 1, z: 2, ailment: kind === null ? null : { kind, steps: 3 } };
}

test("the end of an ailment is told once, where the person is", () => {
  const watch = createAilmentWatch();

  expect(watch([person("frozen")])).toEqual([]);
  expect(watch([person("frozen")])).toEqual([]);
  expect(watch([person(null)])).toEqual([{ kind: "frozen", x: 1, z: 2 }]);
  expect(watch([person(null)])).toEqual([]);
});

test("who leaves the match ends nothing", () => {
  const watch = createAilmentWatch();

  watch([person("gilded")]);

  expect(watch([])).toEqual([]);
});
