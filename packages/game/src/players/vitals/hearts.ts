import { type GroundPoint, metersBetween } from "../../geometry/shapes";
import { stepsIn } from "../../time";
import { mostHealthOf, type Player } from "../player";
import { isFallen } from "./health";

/** What some enemies leave on the ground when they are defeated. */
export const HEART = {
  /** From 0, never, to 1, always. */
  chance: 0.1,
  heals: 25,
  /** It hops out of the enemy, and only then somebody can take it. */
  hopSeconds: 0.45,
  seconds: 20,
  reach: 1.2,
} as const;

/** It belongs to nobody: the first one who needs it takes it. */
export interface Heart extends GroundPoint {
  readonly id: string;
  readonly steps: number;
}

/** Null when it is gone. */
export function stepHeart(heart: Heart): Heart | null {
  const steps = heart.steps + 1;

  return steps >= stepsIn(HEART.seconds) ? null : { ...heart, steps };
}

/** Who is whole leaves it for the others, and who fell needs more than a heart. */
export function canTakeHeart(heart: Heart, player: Player): boolean {
  return (
    heart.steps >= stepsIn(HEART.hopSeconds) &&
    player.health < mostHealthOf(player) &&
    !isFallen(player) &&
    metersBetween(heart, player) <= HEART.reach
  );
}

export function healPlayer(player: Player, health: number): Player {
  return { ...player, health: Math.min(player.health + health, mostHealthOf(player)) };
}
