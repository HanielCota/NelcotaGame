import { expect, test } from "bun:test";

import { CALM_STORM, type StormMark } from "@nelcota/game";

import { marksOf } from "./storm-marks";

const MARK: StormMark = {
  id: 1,
  x: 2,
  z: 3,
  heading: 0,
  metersLeft: 0,
  foe: null,
  steps: 600,
  isOfFan: false,
  isFresh: false,
};

const HERE = { me: "me", pointed: 2, topOf: () => 3 };

test("two people with the same numbers have marks with other names, and only mine is pointed at", () => {
  const storm = { ...CALM_STORM, marks: [MARK, { ...MARK, id: 2, foe: "cashew-1" }] };
  const marks = marksOf(
    [
      { id: "me", storm },
      { id: "friend", storm },
    ],
    HERE,
  );

  expect(marks.map(({ name }) => name)).toEqual(["me 1", "me 2", "friend 1", "friend 2"]);
  expect(marks.filter(({ isPointed }) => isPointed).map(({ name }) => name)).toEqual(["me 2"]);
});

test("the sign goes over the head of who carries it, and near the ground over a dagger", () => {
  const storm = { ...CALM_STORM, marks: [MARK, { ...MARK, id: 2, foe: "cashew-1" }] };

  expect(marksOf([{ id: "me", storm }], HERE).map(({ top }) => top)).toEqual([0, 3]);
});

test("who is another hero has none", () => {
  expect(marksOf([{ id: "me", storm: null }, { id: "friend" }], HERE)).toEqual([]);
});
