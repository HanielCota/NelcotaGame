import { expect, test } from "bun:test";

import { FINALE, type Finale, stepsIn } from "@nelcota/game";

import { createFinaleEar } from "./finale-ear";

function hearAll(moments: readonly (Finale | null)[]): string[][] {
  const hear = createFinaleEar();

  return moments.map((finale) => hear({ finale }).map(({ name }) => name));
}

test("each chestnut that goes into the altar sounds once", () => {
  const at = (fitted: number, extra = 0): Finale => ({
    stage: "altar",
    steps: stepsIn(FINALE.fitSeconds * fitted) + extra,
  });

  expect(hearAll([at(0), at(0, 5), at(1), at(1, 5), at(2)])).toEqual([
    [],
    [],
    ["powerFull"],
    [],
    ["powerFull"],
  ]);
});

test("the band plays when the tree grows, and not when he falls", () => {
  expect(
    hearAll([
      { stage: "waking", steps: 0 },
      { stage: "fight", steps: 0 },
      { stage: "seed", steps: 0 },
      { stage: "bloom", steps: 0 },
      { stage: "bloom", steps: 1 },
    ]),
  ).toEqual([[], [], [], ["blessed", "victory"], []]);
});

test("who enters in the middle, or plays another phase, hears nothing of it", () => {
  expect(hearAll([{ stage: "bloom", steps: 9 }, null, null])).toEqual([[], [], []]);
});
