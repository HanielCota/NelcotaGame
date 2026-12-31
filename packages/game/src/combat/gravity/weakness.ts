import type { Enemy } from "../../enemies/enemy";
import { ENEMIES } from "../../enemies/traits";
import type { StrikeKind } from "../strikes";
import { GRAVITY } from "./gravity-skills";

/** The ground that somebody without weight falls on. It always hurts the same. */
const FALLS: ReadonlySet<StrikeKind> = new Set(["slam", "hurl", "collapse"]);

/** How many times the usual damage a blow does. Everybody gains from who floats, and not only who lifts. */
export function weaknessTo(
  { kind, weakSteps }: Pick<Enemy, "kind" | "weakSteps">,
  strike: StrikeKind,
): number {
  const isFall = !ENEMIES[kind].isBoss && FALLS.has(strike);

  return weakSteps > 0 && !isFall ? GRAVITY.weakShare : 1;
}
