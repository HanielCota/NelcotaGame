import { blessedWait, type Gifts } from "../blessings/blessings";
import { stepsIn } from "../time";

/** The steps until a move is ready again, for somebody with these gifts. */
export function waitSteps(player: { readonly gifts: Gifts }, seconds: number): number {
  return stepsIn(blessedWait(player, seconds));
}
