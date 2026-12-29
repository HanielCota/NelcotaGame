import { canRise, type Player } from "@nelcota/game";

/**
 * The window that waits for who fell. Only the match closes it, when the person stands again. Esc
 * and the gesture that goes back on a phone press its button, because there is no other way out.
 */
export function createFallenWindow(
  dialog: HTMLDialogElement,
  rise: HTMLElement,
): (player: Pick<Player, "action">) => void {
  dialog.addEventListener("cancel", (event) => {
    event.preventDefault(); // some browsers close it anyway, and then the next picture opens it again
    rise.click();
  });

  return (player) => {
    const isWaiting = canRise(player);

    if (isWaiting === dialog.open) {
      return;
    }

    if (!isWaiting) {
      dialog.close();

      return;
    }

    dialog.showModal();
  };
}
