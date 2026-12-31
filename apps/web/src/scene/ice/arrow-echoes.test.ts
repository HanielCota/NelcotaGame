import { expect, test } from "bun:test";

import { createArrowEchoes } from "./arrow-echoes";
import type { ShownArrow } from "./ice-arrow";

const FRAME = 1 / 60;
const ARROW: ShownArrow = {
  id: "arrow-1",
  owner: "ana",
  kind: "iceArrow",
  x: 1,
  z: 2,
  heading: 0,
  isSteady: false,
  seconds: 0.4,
};

test("the tail of an arrow that hit stays for a moment, and then goes away", () => {
  const echoes = createArrowEchoes();

  expect(echoes.follow([ARROW], FRAME)).toMatchObject([{ stoppedSeconds: null }]);

  const pictures = Array.from({ length: 30 }, () => echoes.follow([], FRAME));

  expect(pictures[0]).toMatchObject([{ id: ARROW.id, x: ARROW.x, stoppedSeconds: FRAME }]);
  expect(pictures[3]).toHaveLength(1);
  expect(pictures.at(-1)).toEqual([]);
});

test("an arrow that still flies is never drawn twice", () => {
  const echoes = createArrowEchoes();

  echoes.follow([ARROW], FRAME);

  expect(echoes.follow([{ ...ARROW, x: 3 }], FRAME)).toHaveLength(1);
});
