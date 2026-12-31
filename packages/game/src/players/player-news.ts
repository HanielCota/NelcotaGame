import { startedMove } from "../combat/action";
import type { MatchEvent } from "../match-event";
import { hasFullPower, type Player } from "./player";
import { drainIn } from "./vitals/ailments";

/** What one step of somebody means for who draws it or plays its sound. */
export function newsOf(who: string, before: Player, after: Player): MatchEvent[] {
  const { x, z, action } = after;
  const move = startedMove(action);
  const drain = drainIn(before);
  const news: MatchEvent[] = [];

  if (move !== null) {
    news.push({ kind: "started", who, move, x, z });
  }

  if (drain !== null) {
    news.push({ kind: "drained", who, ...drain, x, z });
  }

  // Time fills the power of the mage. The blows of the others tell it by themselves.
  if (hasFullPower(after) && !hasFullPower(before)) {
    news.push({ kind: "powerFull", who });
  }

  return news;
}
