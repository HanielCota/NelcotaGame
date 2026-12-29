import { type Enemy, stepsUntilBlast } from "../../enemies/enemy";
import type { GroundPoint } from "../../geometry/shapes";
import { type Dummy, stepsUntilStrike } from "../../training/dummies";
import type { Foe } from "../foe";

function isDummy(foe: Foe): foe is Dummy {
  return "strikeSteps" in foe;
}

function isEnemy(foe: Foe): foe is Enemy {
  return "action" in foe;
}

/** Steps until the blow of this foe lands on who stands here. Infinity when none is coming. */
function stepsUntilBlow(foe: Foe, body: GroundPoint): number {
  if (isDummy(foe)) {
    return stepsUntilStrike(foe, body);
  }

  return isEnemy(foe) ? stepsUntilBlast(foe, body) : Infinity;
}

/** Whose blow lands first on who stands here, or null when none is coming. */
export function findNextStriker(body: GroundPoint, foes: readonly Foe[]): Foe | null {
  let striker: Foe | null = null;
  let fewestSteps = Infinity;

  for (const foe of foes) {
    const steps = stepsUntilBlow(foe, body);

    if (steps < fewestSteps) {
      striker = foe;
      fewestSteps = steps;
    }
  }

  return striker;
}
