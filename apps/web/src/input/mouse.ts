/** A point of the window, in pixels from the top left. */
export interface MouseSpot {
  x: number;
  y: number;
}

/** Null while the mouse is over a button, out of the window, or when only fingers touch the game. */
export function listenToMouse(box: HTMLElement): () => MouseSpot | null {
  let spot: MouseSpot | null = null;

  function read({ clientX, clientY, pointerType }: PointerEvent): void {
    spot = pointerType === "mouse" ? { x: clientX, y: clientY } : null;
  }

  box.addEventListener("pointermove", read);
  box.addEventListener("pointerdown", read);
  box.addEventListener("pointerleave", () => {
    spot = null;
  });

  return () => spot;
}
