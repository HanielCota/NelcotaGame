import type { GroundPoint } from "../../geometry/shapes";
import type { Player } from "../../players/player";
import { stepsIn } from "../../time";
import { type Foe, gapTo } from "../foe";
import type { Strike } from "../strikes";
import { SHEET_DANCE } from "./paper-skills";

/** The sheets that he is made of cut who is among them, again and again. */
export function landDance({ action, x, z }: Player, foes: readonly Foe[]): Strike | null {
  if (action.kind !== "sheetDance") {
    return null;
  }

  const since = action.steps - stepsIn(SHEET_DANCE.firstCutAt);

  if (since < 0 || since % stepsIn(SHEET_DANCE.secondsPerCut) !== 0) {
    return null;
  }

  const here: GroundPoint = { x, z };

  return {
    kind: "sheetDance",
    from: here,
    to: here,
    hits: foes
      .filter((foe) => gapTo(here, foe) <= SHEET_DANCE.reach)
      .map((foe) => ({ foe, damage: SHEET_DANCE.damage })),
  };
}
