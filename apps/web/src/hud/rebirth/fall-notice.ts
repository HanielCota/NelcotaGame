import { ALTAR, canRise, type Player, stepsIn } from "@nelcota/game";

import { findPart, setShare, setText } from "../page";
import { describeWait, type Fall, type Words } from "./rebirth-text";

const SILENCE: Words = { title: "", text: "" };

/**
 * What happens now with who is on the ground and cannot rise alone. It is not a window, because the
 * map, the menu and the friends still matter. The part is always in the page, so a reader hears it.
 */
export function createFallNotice(): (
  player: Pick<Player, "action">,
  fall: Fall,
  isAlone: boolean,
) => void {
  const title = findPart("down-title");
  const text = findPart("down-text");
  const vigil = findPart("down-vigil");

  return (player, fall, isAlone) => {
    const { hope } = fall;
    const isWaiting = canRise(player) && (hope.isLost || !isAlone);
    const words = isWaiting ? describeWait(fall) : SILENCE;

    setText(title, words.title);
    setText(text, words.text);
    vigil.hidden = !isWaiting || hope.isLost || hope.vigilSteps === 0;
    setShare(vigil, Math.min(hope.vigilSteps / stepsIn(ALTAR.vigilSeconds), 1));
  };
}
