import type { MatchEvent } from "../../match-event";
import { mostHealthOf, type Player } from "../../players/player";
import { isFallen } from "../../players/vitals/health";
import { stepsIn } from "../../time";
import { isNow } from "../action";
import { type Strike, STRIKE_EFFECTS } from "../strikes";
import { BAT_NIGHT, type Night, NIGHTFALL, NO_NIGHT } from "./axe-skills";

/** The night after one more step. It starts with the blow that calls it. */
export function stepNight({ action, night }: Pick<Player, "action" | "night">): Night {
  if (action.kind === "nightfall" && isNow(action, NIGHTFALL.landsAt)) {
    return { steps: stepsIn(BAT_NIGHT.seconds), heals: BAT_NIGHT.healsAtMost };
  }

  return night.steps > 1 ? { ...night, steps: night.steps - 1 } : NO_NIGHT;
}

/** The player after a blow that hit somebody, or the same one when the night gives nothing. */
export function feedOnBlow(player: Player): Player {
  const { night, health } = player;
  const healed = Math.min(BAT_NIGHT.healsPerBlow, night.heals, mostHealthOf(player) - health);

  if (night.steps === 0 || healed <= 0 || isFallen(player)) {
    return player;
  }

  return { ...player, health: health + healed, night: { ...night, heals: night.heals - healed } };
}

/** Only direct axe hits can feed their owner during the night. */
export function feedOwner(
  players: Map<string, Player>,
  who: string,
  { kind, hits }: Strike,
  events: MatchEvent[],
): void {
  const player = players.get(who);

  if (player === undefined || hits.length === 0 || !STRIKE_EFFECTS[kind].feeds) {
    return;
  }

  const fed = feedOnBlow(player);

  if (fed !== player) {
    const { health, x, z } = player;

    players.set(who, fed);
    events.push({ kind: "healed", who, health: fed.health - health, x, z });
  }
}
