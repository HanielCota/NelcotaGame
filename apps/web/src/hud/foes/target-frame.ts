import { ENEMIES, type Enemy } from "@nelcota/game";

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
  target: Pick<Enemy, "id" | "kind" | "health"> | null,
) => void {
  const frame = findPart("target");
  const picture = findPicture(frame);
  const name = findPart("target-name");
  const health = createMeter(findPart("target-health"));
  let shown: string | null = null;

  return (target) => {
    frame.hidden = target === null;

    if (target === null) {
      shown = null;

      return;
    }

    health.show(target.health, ENEMIES[target.kind].health);

    if (target.id === shown) {
      return;
    }

    shown = target.id;
    picture.src = FOE_LOOKS[target.kind].picture;
    setText(name, FOE_LOOKS[target.kind].name);
    health.settle();
  };
}
