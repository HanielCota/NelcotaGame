import { shareOf } from "../../blessings/blessings";
import { STEP_SECONDS, stepsIn } from "../../time";
import type { Want } from "../command";
import { HERO_STATS, type Player } from "../player";

/** What each move takes. A full bar has five rolls in a row for who fights up close, and four from far. */
export const STAMINA_COSTS: Readonly<Record<Want, number>> = {
  dodge: 30,
  whirlwind: 18,
  dash: 18,
  parry: 15,
  skySword: 0, // the blows already paid for it
  swing: 0,
  drink: 0,
  form: 0,
  clones: 18,
  bomb: 0, // its own time already holds it back
};

/** It starts to come back after a moment without spending, also in the middle of a fight. */
export const STAMINA = { waitSeconds: 0.7, perSecond: 30 } as const;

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
  const { hero, stamina, windedSteps } = player;
  const perSecond = STAMINA.perSecond * (1 + shareOf(player, "breath"));

  return windedSteps > 0
    ? stamina
    : Math.min(stamina + perSecond * STEP_SECONDS, HERO_STATS[hero].stamina);
}
