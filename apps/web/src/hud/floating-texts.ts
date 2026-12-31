/** A point of the window, in pixels from the top left. */
export interface ScreenPoint {
  x: number;
  y: number;
}

/** How each text looks. The styles are in the page, by the name of the class. */
export type TextLook =
  "damage" | "strong-damage" | "wound" | "cure" | "shelter" | "coin" | "praise" | "ailment";

export interface FloatingTexts {
  /** The place is asked again in every picture, because the camera moves. */
  add: (text: string, look: TextLook, findPlace: () => ScreenPoint) => void;
  show: () => void;
}

const MOST_TEXTS = 16;

/** Numbers of the same blow open like a fan, so none hides the other. */
const FAN_PIXELS = [0, 26, -24, 44, -42];

interface Shown {
  element: HTMLElement;
  findPlace: () => ScreenPoint;
}

/** Texts that rise from a point of the world and disappear. The styles move them. */
export function createFloatingTexts(layer: HTMLElement): FloatingTexts {
  const shown: Shown[] = [];
  let added = 0;

  function drop(element: HTMLElement): void {
    const place = shown.findIndex((text) => text.element === element);

    if (place >= 0) {
      shown.splice(place, 1);
    }

    element.remove();
  }

  return {
    add(text, look, findPlace) {
      const holder = document.createElement("div");
      const words = document.createElement("span");
      const [oldest] = shown;

      if (oldest !== undefined && shown.length >= MOST_TEXTS) {
        drop(oldest.element);
      }

      words.textContent = text;
      words.className = look;
      words.addEventListener("animationend", () => {
        drop(holder);
      });
      holder.style.setProperty(
        "--aside",
        `${look === "praise" || look === "ailment" ? 0 : (FAN_PIXELS[added % FAN_PIXELS.length] ?? 0)}px`,
      );
      holder.append(words);
      layer.append(holder);
      shown.push({ element: holder, findPlace });
      added += 1;
    },
    show() {
      for (const { element, findPlace } of shown) {
        const { x, y } = findPlace();

        element.style.translate = `${x.toFixed(1)}px ${y.toFixed(1)}px`;
      }
    },
  };
}
