import { type Enemy, fullHealthOf } from "@nelcota/game";

import { createMeter } from "../meter";
import { findPart, setText } from "../page";
import { FOE_LOOKS } from "./foe-looks";

function findPicture(frame: HTMLElement): HTMLImageElement {
  const picture = frame.querySelector("img");

  if (picture === null) {
    throw new Error("The frame of who is being fought has no picture.");
  }

  return picture;
}

/** The picture, the name and the health of who is being fought. */
export function createTargetFrame(): (
  target: Pick<Enemy, "id" | "kind" | "phase" | "health"> | null,
  isLocked: boolean,
) => void {
  const frame = findPart("target");
  const picture = findPicture(frame);
  const name = findPart("target-name");
  const health = createMeter(findPart("target-health"));
  let shown: string | null = null;

  return (target, isLocked) => {
    if ("locked" in frame.dataset !== isLocked) {
      frame.toggleAttribute("data-locked", isLocked);
      frame.ariaLabel = isLocked ? "Alvo travado" : "Inimigo";
    }

    if (target === null) {
      if (shown !== null) {
        frame.hidden = true;
        shown = null;
      }

      return;
    }

    health.show(target.health, fullHealthOf(target));

    const key = `${target.phase} ${target.id}`; // each phase uses the same names again

    if (key === shown) {
      return;
    }

    const look = FOE_LOOKS[target.phase][target.kind];

    shown = key;
    frame.hidden = false;
    picture.src = look.picture;
    setText(name, look.name);
    health.settle();
  };
}
