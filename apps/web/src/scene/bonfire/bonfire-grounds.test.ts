import { expect, test } from "bun:test";

import type { Action } from "@nelcota/game";

import type { ShownPerson } from "../characters/people";
import { meteorsOf } from "./bonfire-grounds";

const TARGET = { x: 4, z: -2 };
const CALLING: Action = { kind: "meteorCall", steps: 6, target: TARGET };

function person(id: string, action: Action, actionSeconds: number): ShownPerson {
  return {
    id,
    hero: "bonfireMage",
    outfit: null,
    unarmedSteps: 0,
    x: 0,
    z: 0,
    heading: 0,
    speed: 0,
    action,
    actionSeconds,
    ailment: null,
    ailmentSeconds: 0,
  };
}

test("the mark of a meteor is seen from the gesture, before the server calls the rock", () => {
  const player = person("ana", CALLING, 0.1);

  expect(meteorsOf({ player, friends: [], lavaMeteors: [] }, "ana")).toEqual([
    { ...TARGET, gestureSeconds: 0.1, seconds: 0 },
  ]);
});

test("the rock that was called takes the place of the mark of who called it, and of nobody else", () => {
  const player = person("ana", CALLING, 0.5);
  const friends = [person("bia", CALLING, 0.5), person("caio", { kind: "free" }, 3)];
  const rock = { id: "skill-1", owner: "ana", ...TARGET, steps: 6, seconds: 0.1 };

  expect(meteorsOf({ player, friends, lavaMeteors: [rock] }, "ana")).toEqual([
    { ...rock, gestureSeconds: Infinity },
    { ...TARGET, gestureSeconds: 0.5, seconds: 0 },
  ]);
});
