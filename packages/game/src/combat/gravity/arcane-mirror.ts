import { type GroundPoint, metersBetween } from "../../geometry/shapes";
import type { MatchEvent } from "../../match-event";
import type { Player } from "../../players/player";
import { stepsIn } from "../../time";
import { isNow, isPast } from "../action";
import type { Shot } from "../bow/arrows";
import type { LandedBlow } from "../received/late-blows";
import { ARCANE_MIRROR, MIRROR_RETURN } from "./gravity-skills";

/** The barrier of somebody. */
export interface Mirror {
  /** Steps until it is gone. */
  readonly steps: number;
  /** The damage of each thing that it caught. */
  readonly caught: readonly number[];
}

export const NEW_MIRROR: Mirror = { steps: stepsIn(ARCANE_MIRROR.lastsFor), caught: [] };

/** The mirror of somebody after one more step. It waits for the gesture that gives everything back. */
export function stepMirror({ mirror, action }: Pick<Player, "mirror" | "action">): Mirror | null {
  if (mirror === null) {
    return null;
  }

  if (action.kind === "mirrorReturn") {
    return isPast(action, MIRROR_RETURN.releasesAt) ? null : mirror;
  }

  return mirror.steps > 1 ? { ...mirror, steps: mirror.steps - 1 } : null;
}

/** What leaves the barrier in this step, with the damage of each one. */
export function returnedShots({ mirror, action, heading }: Player): (Shot & { damage: number })[] {
  if (mirror === null || action.kind !== "mirrorReturn") {
    return [];
  }

  if (!isNow(action, MIRROR_RETURN.releasesAt)) {
    return [];
  }

  const middle = (mirror.caught.length - 1) / 2;

  return mirror.caught.map((damage, index) => ({
    kind: "mirrorBolt",
    heading: heading + (index - middle) * MIRROR_RETURN.spread,
    prey: null,
    damage: damage * MIRROR_RETURN.returnedShare,
  }));
}

function isCaughtBy(
  { mirror, ...keeper }: Player,
  thrownTo: GroundPoint,
  { reaches }: Pick<LandedBlow, "reaches">,
): boolean {
  const isInReach = metersBetween(keeper, thrownTo) <= ARCANE_MIRROR.reach || reaches(keeper);

  return mirror !== null && isInReach;
}

/** The barrier of somebody, or of who is beside them, stops what was thrown at them. */
export function catchThrown(
  players: Map<string, Player>,
  who: string,
  blow: LandedBlow,
  events: MatchEvent[],
): boolean {
  const { thrownTo, damage, foe } = blow;

  if (thrownTo === null) {
    return false;
  }

  const keepers = [...players].filter(([, player]) => isCaughtBy(player, thrownTo, blow));
  const own = keepers.find(([id]) => id === who)?.[1];

  // Each keeper takes it once, when the blow gets to them. A friend is only safe.
  if (own !== undefined && own.mirror !== null && own.mirror.caught.length < ARCANE_MIRROR.most) {
    const { x, z, mirror } = own;

    players.set(who, { ...own, mirror: { ...mirror, caught: [...mirror.caught, damage] } });
    events.push({ kind: "caught", who, foe: foe.id, x, z });
  }

  return keepers.length > 0;
}
