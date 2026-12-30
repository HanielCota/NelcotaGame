import { expect, test } from "bun:test";

import type { Action } from "@nelcota/game";

import type { Pose } from "../characters/pose";
import { type Cut, cutAfter } from "./counter-line";

const A_FRAME = 1 / 60;

function poseAt(x: number, actionSeconds: number, kind: "counter" | "free" = "counter"): Pose {
  const counter: Action = {
    kind: "counter",
    steps: 1,
    from: { x: x - 2, z: 0 },
    foe: "enemy-0-0",
    meters: 2,
    isPerfect: false,
  };

  return {
    hero: "swordswoman",
    x,
    z: 0,
    heading: 0,
    speed: 0,
    action: kind === "counter" ? counter : { kind },
    actionSeconds,
    ailment: null,
    ailmentSeconds: 0,
  };
}

function follow(poses: readonly Pose[]): Cut | null {
  return poses.reduce<Cut | null>((cut, pose) => cutAfter(cut, pose, A_FRAME), null);
}

test("the stroke stays where the cut was, even when the body moves away", () => {
  expect(follow([poseAt(2, 0.2), poseAt(9, 0.3)])?.to.x).toBe(2);
});

test("the stroke of an answer is never the one of an old answer", () => {
  const rest = Array.from({ length: 60 }, () => poseAt(50, 0, "free"));

  expect(follow([poseAt(2, 0.2), ...rest])).toBeNull();
  // The pictures stopped for a moment, so the first one that shows the new answer is a late one.
  expect(follow([poseAt(2, 0.2), ...rest, poseAt(52, 0.3)])?.to.x).toBe(52);
});
