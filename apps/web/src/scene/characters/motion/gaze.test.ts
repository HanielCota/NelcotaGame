import { expect, test } from "bun:test";

import type { Action } from "@nelcota/game";
import { Bone, Group, Vector3 } from "three";

import type { Pose } from "../pose";
import { Gaze, gazeTo } from "./gaze";

function looking(heading: number, action: Action = { kind: "free" }): Pose {
  return {
    hero: "swordswoman",
    x: 0,
    z: 0,
    heading,
    speed: 0,
    action,
    actionSeconds: 0,
    ailment: null,
    ailmentSeconds: 0,
  };
}

const EAST = { x: 5, z: 0 };
const NORTH = { x: 0, z: -5 };

test("the head turns to the danger, but not as far as an owl", () => {
  expect(gazeTo(looking(Math.PI / 2 - 0.5), EAST)).toBeCloseTo(0.5);
  expect(gazeTo(looking(0), EAST)).toBeCloseTo(1.05);
  expect(gazeTo(looking(0), NORTH)).toBe(0);
});

test("who strikes, or has nothing to fear, looks ahead", () => {
  expect(gazeTo(looking(0, { kind: "dodge", steps: 0 }), EAST)).toBe(0);
  expect(gazeTo(looking(0), null)).toBe(0);
});

test("the turn is around the ground, even when the chest leans", () => {
  const body = new Group();
  const [chest, neck, head] = [new Bone(), new Bone(), new Bone()];

  neck.name = "neck";
  head.name = "Head";
  chest.rotation.x = 0.6;
  neck.rotation.x = -0.6; // the face is level again
  body.add(chest.add(neck.add(head)));

  const gaze = new Gaze(body);

  gaze.update(looking(Math.PI / 2 - 0.5), EAST, 10);
  body.updateMatrixWorld(true);

  const eyes = new Vector3(0, 0, 1).transformDirection(head.matrixWorld);

  expect(Math.atan2(eyes.x, eyes.z)).toBeCloseTo(0.5, 2);
  expect(eyes.y).toBeCloseTo(0, 2);
});
