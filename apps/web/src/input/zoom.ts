import { clamp } from "@nelcota/game";

const KEYS = new Map([
  ["Equal", -1],
  ["NumpadAdd", -1],
  ["Minus", 1],
  ["NumpadSubtract", 1],
]);

/** A turn of a common mouse wheel, in pixels. A touchpad sends many small ones. */
const PIXELS_PER_STEP = 100;

/** The wheel may also count in lines, as in Firefox, or in pages, when Windows is set to that. */
const PIXELS_PER_LINE = 34;
const PIXELS_PER_PAGE = PIXELS_PER_STEP;

const MOST_STEPS_AT_ONCE = 3;

/** With Shift held, the browser says that a common wheel turns to the side. */
function turnOf({ shiftKey, deltaX, deltaY }: WheelEvent): number {
  return shiftKey && deltaY === 0 ? deltaX : deltaY;
}

function pixelsOf(event: WheelEvent): number {
  const turn = turnOf(event);

  switch (event.deltaMode) {
    case WheelEvent.DOM_DELTA_LINE:
      return turn * PIXELS_PER_LINE;
    case WheelEvent.DOM_DELTA_PAGE:
      return turn * PIXELS_PER_PAGE;
    default:
      return turn;
  }
}

/** Reads how far the person asked the camera to go since the last time: more than 0 is away. */
export function listenToZoom(box: HTMLElement): () => number {
  let steps = 0;

  function add(more: number): void {
    steps = clamp(steps + more, -MOST_STEPS_AT_ONCE, MOST_STEPS_AT_ONCE);
  }

  box.addEventListener(
    "wheel",
    (event) => {
      // Also when Ctrl is held, which is how the browser reports two fingers on a touchpad.
      event.preventDefault();
      add(pixelsOf(event) / PIXELS_PER_STEP);
    },
    { passive: false },
  );
  window.addEventListener("keydown", (event) => {
    const step = KEYS.get(event.code);

    if (step !== undefined && !event.ctrlKey && !event.metaKey && !event.altKey) {
      add(step);
    }
  });

  return () => {
    const taken = steps;

    steps = 0;

    return taken;
  };
}
