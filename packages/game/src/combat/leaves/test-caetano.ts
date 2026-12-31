import type { Enemy } from "../../enemies/enemy";
import type { Fight } from "../../fight";
import { FULL_HEALTH, type Player, POWER_TO_FILL } from "../../players/player";
import { stepsIn } from "../../time";
import { HERE, meet } from "../eclipse/test-mage";
import { KATANA_FORM, type LeafForm, type LeafStage } from "./leaf-form";

export const FULL = { power: POWER_TO_FILL.leafSwordsman };
/** To the south of him, where nothing stands. */
export const SOUTH = { x: HERE.x, z: HERE.z + 4 };
/** It rests for so long that it does nothing in a test. */
export const REST = { action: { kind: "rest", steps: -9999 } } as const;

/** Caetano in the open field, looking to the south. */
export function meetCaetano(
  enemies: readonly Enemy[],
  { form = {}, ...more }: Partial<Omit<Player, "form">> & { form?: Partial<LeafForm> } = {},
): Fight {
  return meet(enemies, {
    hero: "leafSwordsman",
    health: FULL_HEALTH,
    ...more,
    form: { ...KATANA_FORM, ...form },
  });
}

/** Him, already in the middle of a transformation. */
export function transformed(
  stage: LeafStage,
  seconds = 20,
): { form: Partial<LeafForm>; power: number } {
  const arena = stage === "arena" ? HERE : null;

  return { ...FULL, form: { stage, steps: stepsIn(seconds), arena } };
}
