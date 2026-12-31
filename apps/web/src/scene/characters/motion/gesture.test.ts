import { expect, test } from "bun:test";

import type { Action } from "@nelcota/game";

import type { Pose } from "../pose";
import { Gestures } from "./gesture";

const LENGTHS = { rise: 1, cheer: 2 };
const PICTURE = 0.1;
const FREE: Action = { kind: "free" };
const FALLEN: Action = { kind: "fallen", steps: 0 };
const DODGE: Action = { kind: "dodge", steps: 0 };

function doing(action: Action, speed = 0): Pose {
  return {
    hero: "swordswoman",
    x: 0,
    z: 0,
    heading: 0,
    speed,
    action,
    actionSeconds: 0,
    ailment: null,
    ailmentSeconds: 0,
  };
}

/** What is shown in each of the next pictures. */
function film(gestures: Gestures, pose: Pose, pictures: number): (string | null)[] {
  return Array.from({ length: pictures }, () => gestures.follow(pose, PICTURE)?.move ?? null);
}

test("who fell gets up once, and then only stands", () => {
  const gestures = new Gestures(LENGTHS);

  film(gestures, doing(FALLEN), 3);

  const shown = film(gestures, doing(FREE), 14);

  expect(shown.slice(0, 9)).toEqual(Array.from({ length: 9 }, () => "rise"));
  expect(shown.at(-1)).toBeNull();
});

test("a step or a roll ends the gesture at once", () => {
  const gestures = new Gestures(LENGTHS);

  gestures.cheer();

  expect(film(gestures, doing(FREE), 2)).toEqual(["cheer", "cheer"]);
  expect(film(gestures, doing(FREE, 5), 1)).toEqual([null]);
  expect(film(gestures, doing(FREE), 1)).toEqual([null]);

  gestures.cheer();

  expect(film(gestures, doing(DODGE), 1)).toEqual([null]);
});

test("the cheer waits for the end of a strike, but not forever", () => {
  const soon = new Gestures(LENGTHS);
  const late = new Gestures(LENGTHS);

  soon.cheer();
  late.cheer();
  film(soon, doing(DODGE), 5);
  film(late, doing(DODGE), 60);

  expect(film(soon, doing(FREE), 1)).toEqual(["cheer"]);
  expect(film(late, doing(FREE), 1)).toEqual([null]);
});
