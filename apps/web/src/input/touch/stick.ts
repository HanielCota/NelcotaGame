import { create } from "nipplejs";

import { STOPPED, type Walk } from "../walk";

const REACH_PIXELS = 56;

/** The drawing ignores pointer events. Forward only the first finger so mouse aiming stays free. */
export function listenToStick(box: HTMLElement, drawing: HTMLElement): () => Walk {
  const stick = create({ zone: drawing, dataOnly: true, mode: "dynamic", size: REACH_PIXELS * 2 });
  let walk = STOPPED;
  let release: ((lost: PointerEvent) => void) | undefined;

  stick.bindEvt(box, "start", (event) => {
    const { initial } = event;

    if (
      !(initial instanceof PointerEvent) ||
      initial.pointerType !== "touch" ||
      stick.actives.size > 0
    ) {
      return;
    }

    box.setPointerCapture(initial.pointerId);
    drawing.style.setProperty("--x", `${initial.clientX}px`);
    drawing.style.setProperty("--y", `${initial.clientY}px`);
    drawing.hidden = false;
    stick.processOnStart(event);

    release = (lost) => {
      if (lost.pointerId === initial.pointerId && stick.actives.has(event.identifier)) {
        stick.processOnEnd(event);
      }
    };

    box.addEventListener("lostpointercapture", release);
  });

  stick.on("move", ({ data: { vector } }) => {
    walk = { right: vector.x, down: -vector.y };
    drawing.style.setProperty("--right", String(walk.right));
    drawing.style.setProperty("--down", String(walk.down));
  });

  stick.on("end", () => {
    if (release !== undefined) {
      box.removeEventListener("lostpointercapture", release);
      release = undefined;
    }

    walk = STOPPED;
    drawing.hidden = true;
  });

  return () => walk;
}
