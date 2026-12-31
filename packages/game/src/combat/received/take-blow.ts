import { softenedDamage } from "../../blessings/blessings";
import type { MatchEvent } from "../../match-event";
import type { Player } from "../../players/player";
import { afflictPlayer } from "../../players/vitals/ailments";
import { holdBlow } from "../../players/vitals/barrier";
import { canBeHurt, hurtPlayer, isFallen } from "../../players/vitals/health";
import type { LandedBlow } from "./late-blows";
import { deflect } from "./parry";

/**
 * A guard stops both the damage and the ailment, and so does a barrier that takes the whole blow.
 * Only a survivor can be afflicted.
 */
export function takeBlow(
  who: string,
  player: Player,
  { foe, damage: usual, ailment }: Omit<LandedBlow, "reaches" | "thrownTo">,
  events: MatchEvent[],
): Player {
  const { x, z } = player;
  const answer = deflect(player, foe);

  if (answer !== null && answer.action.kind === "counter") {
    const { isPerfect } = answer.action;

    events.push({ kind: "deflected", who, foe: foe.id, isPerfect, x, z });

    return answer;
  }

  if (!canBeHurt(player)) {
    return player;
  }

  const { player: covered, held, left: damage } = holdBlow(player, softenedDamage(player, usual));
  const hurt = hurtPlayer(covered, damage);

  if (held > 0) {
    events.push({ kind: "absorbed", who, health: held, x, z });
  }

  if (damage === 0) {
    return hurt;
  }

  events.push({ kind: "hurt", who, damage, x, z });

  if (isFallen(hurt)) {
    events.push({ kind: "fell", who, x, z });

    return hurt;
  }

  if (ailment === null) {
    return hurt;
  }

  const afflicted = afflictPlayer(hurt, ailment);

  if (afflicted !== hurt) {
    events.push({ kind: "afflicted", who, ailment, x, z });
  }

  return afflicted;
}
