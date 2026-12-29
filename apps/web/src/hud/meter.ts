/** From here down, a bar warns. */
const WEAK_SHARE = 0.3;

export interface Meter {
  show: (points: number, full: number) => void;
  /** Drops the trail of the last loss, when the bar starts to speak of somebody else. */
  settle: () => void;
}

/**
 * Shows how much somebody has of something. The styles read `--share` and `data-weak`. The number is
 * written only where the page has a place for it.
 */
export function createMeter(bar: HTMLElement): Meter {
  const number = bar.querySelector(".number");
  let shown = "";

  return {
    show(exact, full) {
      const points = Math.ceil(exact); // only who has nothing left shows 0
      const text = `${points} / ${full}`;

      if (text === shown) {
        return;
      }

      const share = points / full;

      shown = text;
      bar.setAttribute("aria-valuemax", String(full));
      bar.setAttribute("aria-valuenow", String(points));
      bar.style.setProperty("--share", share.toFixed(3));
      bar.dataset["weak"] = String(share <= WEAK_SHARE);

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
