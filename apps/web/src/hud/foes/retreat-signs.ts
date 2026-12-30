import type { ScreenPoint } from "../floating-texts";

export interface RetreatSign {
  readonly id: string;
  /** The point over the head of the boss. */
  readonly place: ScreenPoint;
}

/** Over each boss that gave up the fight and heals, and gone as soon as it is over. */
export function createRetreatSigns(layer: HTMLElement): (signs: readonly RetreatSign[]) => void {
  const [pattern] = layer.children;
  const shown = new Map<string, HTMLElement>();

  if (!(pattern instanceof HTMLElement)) {
    throw new Error("The layer of the retreats has no sign to copy.");
  }

  pattern.remove();

  function add(id: string, model: HTMLElement): HTMLElement {
    const sign = document.importNode(model, true);

    sign.hidden = false;
    shown.set(id, sign);
    layer.append(sign);

    return sign;
  }

  return (signs) => {
    for (const [id, sign] of shown) {
      if (!signs.some((other) => other.id === id)) {
        sign.remove();
        shown.delete(id);
      }
    }

    for (const { id, place } of signs) {
      const sign = shown.get(id) ?? add(id, pattern);

      sign.style.translate = `${place.x.toFixed(1)}px ${place.y.toFixed(1)}px`;
    }
  };
}
