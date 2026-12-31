import type { Blessing } from "@nelcota/game";

const SVG = "http://www.w3.org/2000/svg";

export interface BlessingIcon {
  readonly object: SVGSVGElement;
  readonly show: (blessing: Blessing) => void;
}

/** The drawing of a blessing, from the ones that the page keeps together. Its name is always beside it. */
export function createBlessingIcon(): BlessingIcon {
  const object = document.createElementNS(SVG, "svg");
  const drawing = document.createElementNS(SVG, "use");

  object.classList.add("icon");
  object.setAttribute("viewBox", "0 0 24 24");
  object.ariaHidden = "true";
  object.append(drawing);

  return {
    object,
    show(blessing) {
      drawing.setAttribute("href", `#icon-${blessing}`);
    },
  };
}
