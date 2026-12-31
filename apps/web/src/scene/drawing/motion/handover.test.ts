import { expect, test } from "bun:test";

import { Handover } from "./handover";

const FRAME = 1 / 60;

test("half a turn that is left over goes away little by little", () => {
  const handover = new Handover();

  handover.follow(Math.PI, false, FRAME);

  const first = handover.follow(0, true, FRAME);
  const later = Array.from({ length: 60 }, () => handover.follow(0, false, FRAME));

  expect(Math.abs(first)).toBeGreaterThan(2.4);
  expect(Math.abs(Number(later[5]))).toBeGreaterThan(0.8);
  expect(later.at(-1)).toBeCloseTo(0, 2);
});

test("whole turns leave nothing to undo", () => {
  const handover = new Handover();

  handover.follow(Math.PI * 6, false, FRAME);

  expect(handover.follow(0, true, FRAME)).toBeCloseTo(0);
});

test("inside the same pose the angle is exactly what was asked", () => {
  const handover = new Handover();

  expect([1, 4, 9].map((angle) => handover.follow(angle, false, FRAME))).toEqual([1, 4, 9]);
});
