import type { ScreenPoint } from "../floating-texts";

/** Where the mark of the locked aim goes, in pixels. */
export interface LockPlace {
  /** The middle of the body. */
  readonly middle: ScreenPoint;
  /** From one side of the body to the other. */
  readonly wide: number;
}

/** Around a body there is some air, and a far one still has a mark that is easy to see. */
const AIR = 1.1;
const SMALLEST_PIXELS = 40;

/** Four corners around who the aim is locked on. */
export function createLockMark(mark: HTMLElement): (place: LockPlace | null) => void {
  return (place) => {
    const isHidden = place === null;

    if (mark.hidden !== isHidden) {
      mark.hidden = isHidden;
    }

    if (place === null) {
      return;
    }

    const { middle, wide } = place;
    const side = Math.max(wide * AIR, SMALLEST_PIXELS);

    mark.style.setProperty("--side", `${side.toFixed(0)}px`);
    mark.style.translate = `${middle.x.toFixed(1)}px ${middle.y.toFixed(1)}px`;
  };
}
