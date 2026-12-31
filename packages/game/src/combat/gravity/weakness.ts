import type { Enemy } from "../../enemies/enemy";
import type { StrikeKind } from "../strikes";
import { GRAVITY } from "./gravity-skills";

/** The ground that somebody without weight falls on. It always hurts the same. */
const FALLS: ReadonlySet<StrikeKind> = new Set(["hurl", "collapse"]);

/** If this blow is the ground, for somebody who was in the air. */
export function isFall({ weakSteps }: Pick<Enemy, "weakSteps">, strike: StrikeKind): boolean {
  return weakSteps > 0 && FALLS.has(strike);
}

/** How many times the usual damage a blow does. Everybody gains from who floats, and not only who lifts. */
export function weaknessTo(enemy: Pick<Enemy, "weakSteps">, strike: StrikeKind): number {
  return enemy.weakSteps > 0 && !isFall(enemy, strike) ? GRAVITY.weakShare : 1;
}
