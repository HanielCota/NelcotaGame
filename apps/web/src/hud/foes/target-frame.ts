import { type Enemy, fullHealthOf } from "@nelcota/game";

import { createMeter } from "../meter";
import { findPart, setText } from "../page";
import { foeLookOf } from "./foe-looks";

function findPicture(frame: HTMLElement): HTMLImageElement {
  const picture = frame.querySelector("img");

  if (picture === null) {
    throw new Error("The frame of who is being fought has no picture.");
  }

  return picture;
}

interface TargetState {
  readonly isLocked: boolean;
  /** It gave up the fight, and its health goes up. */
  readonly isHealing: boolean;
}

/** The picture, the name and the health of who is being fought. */
export function createTargetFrame(): (
  target: Pick<Enemy, "id" | "kind" | "phase" | "party" | "health"> | null,
  state: TargetState,
) => void {
  const frame = findPart("target");
  const picture = findPicture(frame);
  const name = findPart("target-name");
  const health = createMeter(findPart("target-health"));
  let shown: string | null = null;

  return (target, { isLocked, isHealing }) => {
    if ("healing" in frame.dataset !== isHealing) {
      frame.toggleAttribute("data-healing", isHealing);
    }

    if ("locked" in frame.dataset !== isLocked) {
      frame.toggleAttribute("data-locked", isLocked);
      frame.ariaLabel = isLocked ? "Alvo selecionado" : "Inimigo";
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

    const look = foeLookOf(target.kind, target.phase);

    shown = key;
    frame.hidden = false;
    picture.src = look.picture;
    setText(name, look.name);
    health.settle();
  };
}
