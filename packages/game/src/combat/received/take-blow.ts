import { softenedDamage } from "../../blessings/blessings";
import { holdWithJerkin } from "../../blessings/jerkin";
import type { MatchEvent } from "../../match-event";
import { mostHealthOf, type Player } from "../../players/player";
import { afflictPlayer } from "../../players/vitals/ailments";
import { type HeldBlow, holdBlow } from "../../players/vitals/barrier";
import { canBeHurt, hurtPlayer, isFallen } from "../../players/vitals/health";
import { breakPride, softenedByLeaves, stopWithLeaves } from "../leaves/leaf-guard";
import { tearBody } from "../paper/paper-body";
import { missedInStorm, softenedByStorm } from "../storm/storm-guard";
import type { LandedBlow } from "./late-blows";
import { sapPoisoned } from "./mud";
import { deflect } from "./parry";

/** Only what is new is told. */
function afflict(
  who: string,
  hurt: Player,
  ailment: LandedBlow["ailment"],
  events: MatchEvent[],
): Player {
  // There is no body left to poison while it is only sheets.
  if (ailment === null || hurt.action.kind === "paperSwarm") {
    return hurt;
  }

  const afflicted = afflictPlayer(hurt, ailment);

  if (afflicted !== hurt) {
    events.push({ kind: "afflicted", who, ailment, x: hurt.x, z: hurt.z });
  }

  return afflicted;
}

/** What a barrier already takes does not spend the jerkin, and the jerkin does not spend the barrier. */
function holdWhole(player: Player, damage: number): HeldBlow {
  const behindBarrier = holdBlow(player, damage);
  const spared = behindBarrier.left > 0 ? holdWithJerkin(player) : null;

  return spared === null ? behindBarrier : { player: spared, held: damage, left: 0 };
}

/** Some blows take a share of all the health that somebody can have, whoever they are. */
function damageOn(player: Player, { damage, healthShare }: Omit<LandedBlow, "reaches">): number {
  return healthShare === undefined ? damage : Math.round(mostHealthOf(player) * healthShare);
}

/**
 * A guard stops both the damage and the ailment, and so does a barrier or a jerkin that takes the whole
 * blow.
 * Only a survivor can be afflicted.
 */
export function takeBlow(
  who: string,
  player: Player,
  blow: Omit<LandedBlow, "reaches">,
  events: MatchEvent[],
): Player {
  const { foe, ailment } = blow;
  const usual = damageOn(player, blow);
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

  const untouched = missedInStorm(player, blow) ?? stopWithLeaves(player, blow);

  if (untouched !== null) {
    events.push({ kind: "absorbed", who, health: usual, x, z });

    return untouched;
  }

  const softened = softenedByStorm(player, softenedByLeaves(player, softenedDamage(player, usual)));
  const { player: covered, held, left: damage } = holdWhole(player, softened);
  const hurt = tearBody(player, hurtPlayer(damage > 0 ? breakPride(covered) : covered, damage));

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

  return afflict(who, sapPoisoned(who, hurt, blow, events), ailment, events);
}
