import { shareOf } from "../../blessings/blessings";
import { STEP_SECONDS, stepsIn } from "../../time";
import type { Want } from "../command";
import { FULL_STAMINA, type Player } from "../player";

/** What each move takes. A full bar has three rolls in a row, or the three skills and one roll. */
export const STAMINA_COSTS: Readonly<Record<Want, number>> = {
  dodge: 30,
  whirlwind: 18,
  dash: 18,
  parry: 15,
  skySword: 0, // the blows already paid for it
  swing: 0,
  drink: 0,
  rise: 0,
};

/** It starts to come back after a moment without spending, also in the middle of a fight. */
export const STAMINA = { waitSeconds: 0.7, perSecond: 26 } as const;

export function hasStaminaFor({ stamina }: Pick<Player, "stamina">, want: Want): boolean {
  return stamina >= STAMINA_COSTS[want];
}

/** The player who has just paid for a move. What costs nothing does not hold the bar back. */
export function spendStamina(player: Player, want: Want): Player {
  const cost = STAMINA_COSTS[want];

  return cost === 0
    ? player
    : {
        ...player,
        stamina: player.stamina - cost,
        windedSteps: stepsIn(STAMINA.waitSeconds),
      };
}

/** The stamina of somebody after one more step. */
export function recoverStamina(player: Player): number {
  const { stamina, windedSteps } = player;
  const perSecond = STAMINA.perSecond * (1 + shareOf(player, "breath"));

  return windedSteps > 0 ? stamina : Math.min(stamina + perSecond * STEP_SECONDS, FULL_STAMINA);
}
