import { isTransformed, type LeafForm, type Player, STEP_SECONDS } from "@nelcota/game";

import { STAGE_LOOKS } from "./heroes/leaf-looks";
import { findPart, setText } from "./page";

const ROLL = "Rolar";

function writeSeconds({ steps }: LeafForm): string {
  return String(Math.ceil(steps * STEP_SECONDS));
}

/** What only the swordsman of the leaves has over his buttons: how long he stays as he is, his fast steps and what the roll leaves. */
export function createLeafSign(): (player: Pick<Player, "form">) => void {
  const sign = findPart("stage");
  const name = findPart("stage-name");
  const seconds = findPart("stage-seconds");
  const flashes = findPart("flash-count");
  const guard = findPart("guard-ready");
  const roll = findPart("roll-name");

  return ({ form }) => {
    const isLasting = form !== null && isTransformed({ form });
    const guardName = form === null ? null : STAGE_LOOKS[form.stage].guard;

    sign.hidden = !isLasting;
    flashes.hidden = form === null || isLasting;
    guard.hidden = form === null || guardName === null || form.guardWait > 0;
    setText(roll, guardName === null ? ROLL : `${ROLL} e ${guardName}`);

    if (form === null) {
      return;
    }

    setText(flashes, String(form.flashes));

    if (isLasting) {
      setText(name, STAGE_LOOKS[form.stage].name);
      setText(seconds, writeSeconds(form));
    }
  };
}
