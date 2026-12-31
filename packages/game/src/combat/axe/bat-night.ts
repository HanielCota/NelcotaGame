import type { MatchEvent } from "../../match-event";
import { mostHealthOf, type Player } from "../../players/player";
import { isFallen } from "../../players/vitals/health";
import { stepsIn } from "../../time";
import { isNow } from "../action";
import { type Strike, STRIKE_EFFECTS, type StrikeKind } from "../strikes";
import { BAT_NIGHT, type Night, NIGHTFALL, NO_NIGHT } from "./axe-skills";

/** The night after one more step. It starts together with the blow that calls it. */
export function stepNight({ action, night }: Pick<Player, "action" | "night">): Night {
  if (action.kind === "nightfall" && isNow(action, NIGHTFALL.landsAt)) {
    return { steps: stepsIn(BAT_NIGHT.seconds), heals: BAT_NIGHT.healsAtMost };
  }

  return night.steps > 1 ? { ...night, steps: night.steps - 1 } : NO_NIGHT;
}

/** From the gesture that calls the night to its end. */
export function isInNight({ action, night }: Pick<Player, "action" | "night">): boolean {
  return night.steps > 0 || action.kind === "nightfall";
}

/** The damage of a blow, for who may be in their night. */
export function strongerAtNight(
  { night }: Pick<Player, "night">,
  kind: StrikeKind,
  damage: number,
): number {
  const isStronger = night.steps > 0 && STRIKE_EFFECTS[kind].growsAtNight;

  return isStronger ? damage * BAT_NIGHT.bloodTimes : damage;
}

interface Bite {
  readonly strike: Strike;
  /** The damage of the whole blow. */
  readonly caused: number;
}

/** The health that a blow offers in the night, before any limit of who drinks it. */
function offeredBy({ strike: { kind, hits }, caused }: Bite): number {
  if (kind === "nightfall") {
    const { heals, healsPerFoe, healsAtMost } = BAT_NIGHT.opening;

    return Math.min(heals + healsPerFoe * hits.length, healsAtMost);
  }

  return STRIKE_EFFECTS[kind].feeds ? caused * BAT_NIGHT.healsShare : 0;
}

/** Gives who struck the health that their night takes from the blow, if there is any left in it. */
export function drinkBlood(
  players: Map<string, Player>,
  who: string,
  bite: Bite,
  events: MatchEvent[],
): void {
  const player = players.get(who);

  if (player === undefined || player.night.steps === 0 || isFallen(player)) {
    return;
  }

  const { night, x, z } = player;
  const { kind, hits } = bite.strike;
  const isOpening = kind === "nightfall";
  const missing = Math.max(mostHealthOf(player) - player.health, 0);
  const health = Math.min(offeredBy(bite), night.heals, missing);

  if (health <= 0 && !isOpening) {
    return;
  }

  players.set(who, {
    ...player,
    health: player.health + health,
    night: { ...night, heals: night.heals - health },
  });
  events.push({
    kind: "fed",
    who,
    health,
    isOpening,
    sources: hits.map(({ foe }) => ({ x: foe.x, z: foe.z })), // only the place: pages refuse a message with more
    x,
    z,
  });
}
