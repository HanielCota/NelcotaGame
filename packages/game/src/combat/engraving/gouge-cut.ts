import { turnBetween } from "../../geometry/blend";
import { headingTo } from "../../geometry/shapes";
import type { Player } from "../../players/player";
import { type Action, isNow } from "../action";
import { type Foe, gapTo } from "../foe";
import type { ComboStep } from "../skills";
import type { Strike } from "../strikes";
import { GOUGE_CUT } from "./engraving-skills";

const FALCON_STEP: ComboStep = 2;

/** If this cut flies away as a falcon, instead of staying in front of him. */
export function isFalcon({ combo }: { readonly combo: ComboStep }): boolean {
  return combo === FALCON_STEP;
}

/** The ink that the gouge leaves in the air in this step, or null. The falcon hurts by itself. */
export function landGougeCut(
  player: Player,
  action: Extract<Action, { kind: "gougeCut" }>,
  foes: readonly Foe[],
): Strike | null {
  if (isFalcon(action) || !isNow(action, GOUGE_CUT.landsAt)) {
    return null;
  }

  const here = { x: player.x, z: player.z };
  const isInFront = (foe: Foe): boolean =>
    Math.abs(turnBetween(player.heading, headingTo(player, foe))) <= GOUGE_CUT.halfArc;

  return {
    kind: "gougeCut",
    from: here,
    to: here,
    hits: foes
      .filter((foe) => gapTo(here, foe) <= GOUGE_CUT.reach && isInFront(foe))
      .map((foe) => ({ foe, damage: GOUGE_CUT.damage })),
  };
}
