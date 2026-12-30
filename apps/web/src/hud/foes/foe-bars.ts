import type { ScreenPoint } from "../floating-texts";
import { setShare } from "../page";

export interface FoeBar {
  id: string;
  /** How much health is left, from 0 to 1. */
  share: number;
  place: ScreenPoint;
}

function createBar(): HTMLElement {
  const bar = document.createElement("div");
  const lost = document.createElement("div");
  const left = document.createElement("div");

  bar.className = "bar";
  lost.className = "lost";
  left.className = "left";
  bar.append(lost, left);

  return bar;
}

/** A small bar over the head of each foe of the list. */
export function createFoeBars(layer: HTMLElement): (foes: readonly FoeBar[]) => void {
  const bars = new Map<string, HTMLElement>();

  return (foes) => {
    for (const [id, bar] of bars) {
      if (!foes.some((foe) => foe.id === id)) {
        bar.remove();
        bars.delete(id);
      }
    }

    for (const { id, share, place } of foes) {
      const bar = bars.get(id) ?? createBar();

      if (!bars.has(id)) {
        bars.set(id, bar);
        layer.append(bar);
      }

      setShare(bar, share);
      bar.style.translate = `${place.x.toFixed(1)}px ${place.y.toFixed(1)}px`;
    }
  };
}
