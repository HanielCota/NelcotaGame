import { findPart } from "../page";
import { pickTip } from "./tips";

export interface LoadingScreen {
  /** How much is ready, from 0 to 1. The bar never goes back, even if there is more to load. */
  show: (share: number) => void;
  /** Offers to open the page again. The status of the page tells what happened. */
  fail: () => void;
  close: () => void;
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
