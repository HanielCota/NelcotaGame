import { canRise, type Player } from "@nelcota/game";

import { findPart, setText } from "../page";
import { describeRise, type Fall } from "./rebirth-text";

/**
 * The window of who fell and plays alone. Only the match closes it, when the person stands again. Esc
 * and the gesture that goes back on a phone press its button, because there is no other way out.
 */
export function createFallenWindow(
  dialog: HTMLDialogElement,
  rise: HTMLElement,
): (player: Pick<Player, "action">, fall: Fall, isAlone: boolean) => void {
  const text = findPart("fallen-text");

  dialog.addEventListener("cancel", (event) => {
    event.preventDefault(); // some browsers close it anyway, and then the next picture opens it again
    rise.click();
  });

  return (player, fall, isAlone) => {
    const { rebirthsLeft, isLost } = fall.hope;
    const isWaiting = isAlone && rebirthsLeft > 0 && !isLost && canRise(player);

    if (isWaiting === dialog.open) {
      return;
    }

    if (!isWaiting) {
      dialog.close();

      return;
    }

    setText(text, describeRise(fall));
    dialog.showModal();
  };
}
