import { softenedDamage } from "../../blessings/blessings";
import type { MatchEvent } from "../../match-event";
import type { Player } from "../../players/player";
import { afflictPlayer } from "../../players/vitals/ailments";
import { hurtPlayer, isFallen } from "../../players/vitals/health";
import type { LandedBlow } from "./late-blows";
import { deflect } from "./parry";

/** A guard stops both the damage and the ailment. Only a survivor can be afflicted. */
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

  const damage = softenedDamage(player, usual);
  const hurt = hurtPlayer(player, damage);

  if (hurt === player) {
    return player;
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
