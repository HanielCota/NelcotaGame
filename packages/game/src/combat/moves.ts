import type { Command, Want } from "../players/command";
import type { Player } from "../players/player";
import { stepsIn } from "../time";
import { canCut } from "./action";
import { walkHeading } from "./aiming/aim";
import type { Foe } from "./foe";
import { type ComboStep, DODGE } from "./skills";

/** What one button does for somebody. */
export interface Move {
  readonly want: Want;
  /** It spends no stamina. */
  readonly isFree?: boolean;
  readonly isReady: (player: Player) => boolean;
  readonly start: (player: Player, command: Command, foes: readonly Foe[]) => Player;
}

/** Every weapon strikes in the same rhythm: two light blows and a strong one. */
export const NEXT_IN_COMBO: Record<ComboStep, ComboStep> = { 0: 1, 1: 2, 2: 0 };

/** Everybody rolls in the same way, whatever they hold. It is only a fast step: it protects from nothing. */
export const ROLL: Move = {
  want: "dodge",
  isReady: ({ action, waits }) => waits.dodge === 0 && canCut(action),
  start: (player, command) => ({
    ...player,
    heading: walkHeading(command) ?? player.heading,
    action: { kind: "dodge", steps: 0 },
    waits: { ...player.waits, dodge: stepsIn(DODGE.wait) },
  }),
};
