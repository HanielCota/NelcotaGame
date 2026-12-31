import { type GroundPoint, metersBetween } from "../../../geometry/shapes";
import { stepsIn } from "../../../time";
import { type Foe, gapTo } from "../../foe";
import type { Strike } from "../../strikes";

/** The ground under the tail of the peacock, until the page closes. */
export const PEACOCK_PAGE = {
  /** Nine meters from side to side. */
  reach: 4.5,
  closesAt: 6,
  /** The closed page stays for a moment, and does nothing anymore. */
  staysFor: 0.5,
  damage: 160,
} as const;

const CLOSING_STEP = stepsIn(PEACOCK_PAGE.closesAt);
const LAST_STEP = CLOSING_STEP + stepsIn(PEACOCK_PAGE.staysFor);

export interface PeacockPage extends GroundPoint {
  readonly id: string;
  readonly owner: string;
  readonly steps: number;
}

/** Null when it is over. */
export function stepPage(page: PeacockPage): PeacockPage | null {
  const steps = page.steps + 1;

  return steps >= LAST_STEP ? null : { ...page, steps };
}

/** If what is drawn in this place is not spent. */
export function keepsDrawing(pages: readonly PeacockPage[], place: GroundPoint): boolean {
  return pages.some(
    (page) => page.steps < CLOSING_STEP && metersBetween(page, place) <= PEACOCK_PAGE.reach,
  );
}

/** The page closes on everybody who is on it, even when nobody is. */
export function landPage({ x, z, steps }: PeacockPage, foes: readonly Foe[]): Strike | null {
  if (steps !== CLOSING_STEP) {
    return null;
  }

  const here = { x, z };

  return {
    kind: "pageClose",
    from: here,
    to: here,
    hits: foes
      .filter((foe) => gapTo(here, foe) <= PEACOCK_PAGE.reach)
      .map((foe) => ({ foe, damage: PEACOCK_PAGE.damage })),
  };
}
