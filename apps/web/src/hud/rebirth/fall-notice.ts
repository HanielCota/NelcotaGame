import { REBIRTH, stepsIn } from "@nelcota/game";

import { findPart, setShare, setText } from "../page";
import { describeFall, type Fall, type Words } from "./rebirth-text";

const SILENCE: Words = { title: "", text: "" };

/**
 * What happens now with who is on the ground. It is not a window, because the map, the menu and the
 * friends still matter. The part is always in the page, so a reader hears it.
 */
export function createFallNotice(): (fall: Fall | null) => void {
  const title = findPart("down-title");
  const text = findPart("down-text");
  const vigil = findPart("down-vigil");

  return (fall) => {
    const words = fall === null ? SILENCE : describeFall(fall);
    const isHelped = fall !== null && fall.stage === "helped" && !fall.hope.isLost;

    setText(title, words.title);
    setText(text, words.text);
    vigil.hidden = !isHelped;

    if (isHelped) {
      setShare(vigil, Math.min((fall.hope.vigil?.steps ?? 0) / stepsIn(REBIRTH.vigilSeconds), 1));
    }
  };
}
