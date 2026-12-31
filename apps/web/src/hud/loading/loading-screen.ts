import { findPart } from "../page";
import { pickTip } from "./tips";

const RECOVERY_MS = 15_000;

export interface LoadingScreen {
  /** How much is ready, from 0 to 1. The bar never goes back, even if there is more to load. */
  show: (share: number) => void;
  /** Offers to open the page again. The status of the page tells what happened. */
  fail: () => void;
  close: () => void;
  showRecovery: (state: "restoring" | "restored" | "failed") => void;
}

/** A room can clear the connection status while the graphics are still unavailable. */
function createRecovery(): LoadingScreen["showRecovery"] {
  const dialog = findPart("graphics");
  const message = findPart("graphics-message");
  const reload = findPart("graphics-reload");
  let timer: number | undefined;

  if (!(dialog instanceof HTMLDialogElement)) {
    throw new Error("The graphics window is not a dialog.");
  }

  dialog.addEventListener("cancel", (event) => {
    event.preventDefault();
  });
  reload.addEventListener("click", () => {
    location.reload();
  });

  function offerReload(): void {
    message.textContent = "Não foi possível restaurar a imagem. Recarregue a página para voltar.";
    reload.hidden = false;
    reload.focus();
  }

  return (state) => {
    window.clearTimeout(timer);

    if (state === "restored") {
      dialog.close();

      return;
    }

    dialog.showModal();

    if (state === "failed") {
      offerReload();

      return;
    }

    timer = window.setTimeout(offerReload, RECOVERY_MS);
  };
}

/** What the person sees until the game can be played. The page already comes with it open. */
export function createLoadingScreen(): LoadingScreen {
  const screen = findPart("loading");
  const bar = findPart("loading-bar");
  const track = findPart("loading-track");
  const tip = findPart("loading-tip");
  const retry = findPart("loading-retry");
  let shown = 0;

  tip.textContent = `Dica: ${pickTip()}`;
  retry.addEventListener("click", () => {
    location.reload();
  });

  return {
    showRecovery: createRecovery(),
    show(share) {
      const percent = Math.floor(Math.min(share, 1) * 100);

      if (percent <= shown) {
        return;
      }

      shown = percent;
      bar.setAttribute("aria-valuenow", String(percent));
      track.style.setProperty("--share", String(percent / 100));
    },
    fail() {
      track.hidden = true;
      tip.hidden = true;
      retry.hidden = false;
    },
    close() {
      screen.hidden = true;
    },
  };
}
