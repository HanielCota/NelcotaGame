import { expect, test } from "bun:test";

import { STANDING } from "@nelcota/game";

import type { Body } from "../../scene/view/aim";
import { createStillMatch } from "../match/still-match";
import { findHelped } from "./battle-cursor";

const { player } = createStillMatch();
const NEAR: Body = { id: "near", radius: 0.5, x: player.x + 2, z: player.z };

test("who the attack would turn to is shown before it", () => {
  expect(findHelped(player, STANDING, [NEAR])).toEqual({ id: "near", isInReach: true });
});

test("nobody is shown when the attack gets to nobody, or when who plays fell", () => {
  const fallen = { ...player, action: { kind: "fallen", steps: 0 } as const };

  expect(findHelped(player, STANDING, [{ ...NEAR, x: player.x + 9 }])).toBeNull();
  expect(findHelped(fallen, STANDING, [NEAR])).toBeNull();
});
