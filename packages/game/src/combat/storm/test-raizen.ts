import type { Enemy } from "../../enemies/enemy";
import type { Fight } from "../../fight";
import { FULL_HEALTH, type Player, POWER_TO_FILL } from "../../players/player";
import { stepsIn } from "../../time";
import { HERE, hitsOf, meet, playerOf } from "../eclipse/test-mage";
import { cashewAt } from "../engraving/test-niri";
import type { StrikeKind } from "../strikes";
import { CALM_STORM, type StormForm } from "./storm-form";
import { markFoe, type StormMark } from "./storm-marks";

export const FULL = { power: POWER_TO_FILL.stormRunner };

/** Nothing stands around here, so a jump and a dagger go as far as they can. */
export const SOUTH = { x: HERE.x, z: HERE.z + 6 };

/** Raizen in the open field, looking to the south. */
export function meetRaizen(
  enemies: readonly Enemy[],
  { storm = {}, ...more }: Partial<Omit<Player, "storm">> & { storm?: Partial<StormForm> } = {},
): Fight {
  return meet(enemies, {
    hero: "stormRunner",
    health: FULL_HEALTH,
    ...more,
    storm: { ...CALM_STORM, ...storm },
  });
}

/** Somebody who takes everything and does nothing. */
export function tough(meters: number, aside = 0, id = "enemy-0", more: Partial<Enemy> = {}): Enemy {
  return cashewAt(
    HERE.x + aside,
    HERE.z + meters,
    { action: { kind: "rest", steps: -9999 }, health: 9000, ...more },
    id,
  );
}

export function marked(...enemies: readonly Enemy[]): Pick<StormForm, "marks" | "nextMark"> {
  return {
    marks: enemies.map((enemy, index) => markFoe(index + 1, enemy)),
    nextMark: enemies.length + 1,
  };
}

/** A dagger that already stopped on the ground. */
export function stuckAt(id: number, x: number, z: number): StormMark {
  return { ...markFoe(id, { id: "nobody", radius: 0, x, z }), foe: null };
}

/** The supreme form, already open. */
export function ascended(
  more: Partial<StormForm> = {},
  seconds = 15,
): { storm: Partial<StormForm>; power: number } {
  return { ...FULL, storm: { ...more, ascendedSteps: stepsIn(seconds) } };
}

export function stormOf(fight: Fight): StormForm {
  const { storm } = playerOf(fight);

  if (storm === null) {
    throw new Error("Ana does not play with Raizen.");
  }

  return storm;
}

export function damages(events: Parameters<typeof hitsOf>[0], strike: StrikeKind): number[] {
  return hitsOf(events, strike).map(({ damage }) => Math.round(damage));
}
