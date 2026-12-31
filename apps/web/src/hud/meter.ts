import { setGone, setShare } from "./page";

/** From here down, a bar warns. */
const WEAK_SHARE = 0.3;

export interface Meter {
  /** Who is not whole can only fill a part of the bar, up to `most`. */
  show: (points: number, full: number, most?: number) => void;
  /** Drops the trail of the last loss, when the bar starts to speak of somebody else. */
  settle: () => void;
}

/**
 * Shows how much somebody has of something. The styles read `--share`, `--gone` and `data-weak`. The number is
 * written only where the page has a place for it.
 */
export function createMeter(bar: HTMLElement): Meter {
  const number = bar.querySelector(".number");
  let shown = "";

  return {
    show(exact, full, most = full) {
      const points = Math.ceil(exact); // only who has nothing left shows 0
      const text = `${points} / ${most}`;

      if (text === shown) {
        return;
      }

      shown = text;
      bar.setAttribute("aria-valuemax", String(most));
      bar.setAttribute("aria-valuenow", String(points));
      setShare(bar, points / full);
      setGone(bar, 1 - most / full);
      bar.dataset["weak"] = String(points / most <= WEAK_SHARE);

      if (number !== null) {
        number.textContent = text;
      }
    },
    settle() {
      for (const animation of bar.getAnimations({ subtree: true })) {
        animation.finish();
      }
    },
  };
}
