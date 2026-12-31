import { limitWalk, STOPPED, type Walk } from "../walk";

const REACH_PIXELS = 56; // from the middle of the stick to the fastest run

/**
 * A stick that appears where a finger holds the ground, and follows it. The mouse is left free for
 * aiming. The drawing is an element of the page, whose place and lean are in the CSS variables --x,
 * --y, --right and --down.
 */
export function listenToStick(box: HTMLElement, drawing: HTMLElement): () => Walk {
  let finger: { id: number; x: number; y: number } | null = null;
  let walk = STOPPED;

  function lean(wanted: Walk): void {
    walk = wanted;
    drawing.style.setProperty("--right", String(walk.right));
    drawing.style.setProperty("--down", String(walk.down));
  }

  box.addEventListener("pointerdown", (event) => {
    // A second finger that misses a button does not take the walk from the first.
    if (event.pointerType !== "touch" || finger !== null) {
      return;
    }

    box.setPointerCapture(event.pointerId);
    finger = { id: event.pointerId, x: event.clientX, y: event.clientY };
    drawing.style.setProperty("--x", `${event.clientX}px`);
    drawing.style.setProperty("--y", `${event.clientY}px`);
    drawing.hidden = false;
    lean(STOPPED);
  });
  box.addEventListener("pointermove", (event) => {
    if (finger?.id !== event.pointerId) {
      return;
    }

    lean(
      limitWalk({
        right: (event.clientX - finger.x) / REACH_PIXELS,
        down: (event.clientY - finger.y) / REACH_PIXELS,
      }),
    );
  });
  box.addEventListener("lostpointercapture", (event) => {
    if (finger?.id !== event.pointerId) {
      return;
    }

    finger = null;
    drawing.hidden = true;
    lean(STOPPED);
  });

  return () => walk;
}
