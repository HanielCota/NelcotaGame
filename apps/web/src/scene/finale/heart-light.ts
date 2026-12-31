import { type BossPart, countFitted } from "@nelcota/game";
import { Color } from "three";

import type { ShownFinale } from "../shown-fight";
import { heartGlow } from "../terrain/heart-color";
import { colorOfChestnut } from "./chestnut";

const BLACK = new Color(0);
const PARTS: Readonly<Record<BossPart, Color>> = {
  1: new Color("#ffae2b"),
  2: new Color("#3fe38a"),
  3: new Color("#ff4a26"),
};
const DAWN = new Color("#ffd97a");
const PER_SECOND = 3.5;

const goal = new Color();

function chooseGoal({ stage, steps, seconds }: ShownFinale, part: BossPart): Color {
  switch (stage) {
    case "altar": {
      const fitted = countFitted({ stage, steps });

      return fitted === 0 ? BLACK : goal.set(colorOfChestnut(fitted - 1)).multiplyScalar(0.8);
    }

    case "waking":
      return seconds < 3 ? BLACK : PARTS[1];
    case "fight":
      return PARTS[part];
    case "seed":
      return BLACK;
    case "bloom":
      return DAWN;
  }
}

/** The light in the cracks of the last floor goes from one color to the other. */
export function lightHeart(finale: ShownFinale, part: BossPart, seconds: number): void {
  heartGlow.value.lerp(chooseGoal(finale, part), 1 - Math.exp(-PER_SECOND * seconds));
}
