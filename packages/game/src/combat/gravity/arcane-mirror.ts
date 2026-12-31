import { type GroundPoint, metersBetween } from "../../geometry/shapes";
import type { MatchEvent } from "../../match-event";
import type { Player } from "../../players/player";
import { stepsIn } from "../../time";
import type { LandedBlow } from "../received/late-blows";
import { ARCANE_MIRROR } from "./gravity-skills";

/** The barrier of somebody. */
export interface Mirror {
  /** Steps until it is gone. */
  readonly steps: number;
  /** How many blows it already gave back. */
  readonly caught: number;
}

export const NEW_MIRROR: Mirror = { steps: stepsIn(ARCANE_MIRROR.lastsFor), caught: 0 };

/** The mirror of somebody after one more step. */
export function stepMirror(mirror: Mirror | null): Mirror | null {
  return mirror !== null && mirror.steps > 1 ? { ...mirror, steps: mirror.steps - 1 } : null;
}

/** A thing in the air stops at the barrier, also for who stands beside its owner. */
function stops({ mirror, ...keeper }: Player, thrownTo: GroundPoint | null): boolean {
  return (
    mirror !== null && thrownTo !== null && metersBetween(keeper, thrownTo) <= ARCANE_MIRROR.reach
  );
}

/** What the barrier does with a blow: nothing, only stop it, or give it back. */
type Answer = "none" | "stopped" | "returned";

/** The barrier of somebody, or of who is beside them, takes the blow in their place. */
export function mirrorBlow(
  players: Map<string, Player>,
  who: string,
  blow: LandedBlow,
  events: MatchEvent[],
): Answer {
  const { thrownTo, foe, reaches } = blow;
  const own = players.get(who);

  // Each keeper gives it back once, when the blow gets to them. A friend is only safe.
  if (own !== undefined && own.mirror !== null && (reaches(own) || stops(own, thrownTo))) {
    const { x, z, mirror } = own;

    players.set(who, { ...own, mirror: { ...mirror, caught: mirror.caught + 1 } });
    events.push({ kind: "caught", who, foe: foe.id, x, z });

    return "returned";
  }

  return [...players.values()].some((keeper) => stops(keeper, thrownTo)) ? "stopped" : "none";
}
