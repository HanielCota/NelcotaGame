import { clamp } from "../geometry/blend";
import type { Command } from "../players/command";
import type { Player } from "../players/player";
import { aimSwing } from "./aiming/aim";
import type { Foe } from "./foe";

/** The step of a swing grows this much, at most, to reach somebody. */
const EXTRA_STRIDE = 1.1;

/** The step of a swing grows this much, at most, when the person walks to where it cuts. */
const WALKING_STRIDE = 0.6;

interface Stride {
  /** The step that goes with the cut when nobody is near. */
  readonly stride: number;
  /** Where the swing wants the skin of its target: far enough for the whole blade. */
  readonly bestGap: number;
}

/** Meters that the walk adds to a swing. Walking to the side or away adds nothing. */
function walkingStride(command: Command, heading: number): number {
  const { x, z } = command.walk;

  return WALKING_STRIDE * Math.max(x * Math.sin(heading) + z * Math.cos(heading), 0);
}

/** To where a swing turns, and the step forward that takes its blade to who is there. */
export function stepIntoSwing(
  player: Player,
  command: Command,
  foes: readonly Foe[],
  { stride, bestGap }: Stride,
): { readonly heading: number; readonly meters: number } {
  const { heading, gap } = aimSwing(player, command, foes);
  const meters =
    gap === null
      ? stride + walkingStride(command, heading)
      : clamp(gap - bestGap, 0, stride + EXTRA_STRIDE);

  return { heading, meters };
}
