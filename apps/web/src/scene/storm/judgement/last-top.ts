import { floorHeightAt, JUDGEMENT, smoothstep as stepOf } from "@nelcota/game";

import type { StrikeEffect } from "../../strikes/strike-effect";
import { createThunderTop } from "../top/thunder-top";

/** From its middle to its border, in meters. */
const SIZE = 2.9;
const GROWS_AT = JUDGEMENT.cutsFrom + 0.55;
const FALLS_AT = JUDGEMENT.burstsAt - 0.16;
const SKY_METERS = 6.2;
const GONE_SECONDS = 0.18;

/** The giant top that grows over the target in the last blow, and falls on it. */
export function createLastTop(): StrikeEffect {
  const top = createThunderTop();

  return {
    object: top.object,
    show({ action, actionSeconds }, seconds) {
      if (action.kind !== "judgement") {
        top.object.visible = false;

        return;
      }

      const { target } = action;
      const { burstsAt } = JUDGEMENT;
      const fallen = Math.min(Math.max((actionSeconds - FALLS_AT) / (burstsAt - FALLS_AT), 0), 1);
      const grown = stepOf(actionSeconds, GROWS_AT, FALLS_AT);
      const gone = stepOf(actionSeconds, burstsAt, burstsAt + GONE_SECONDS);

      top.object.position.set(
        target.x,
        floorHeightAt(target) + SKY_METERS * (1 - fallen ** 2) + SIZE * 0.8,
        target.z,
      );
      top.show(SIZE * grown * (1 - gone), 1, seconds);
    },
  };
}
