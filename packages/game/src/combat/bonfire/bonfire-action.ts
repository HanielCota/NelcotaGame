import type { GroundPoint } from "../../geometry/shapes";
import type { Underway } from "../../time";
import type { ComboStep, MoveTiming } from "../skills";
import { EMBER_CLOAK, FLAME_LANE, HEARTH_CALL, METEOR_CALL, SPARK } from "./bonfire-skills";

/** What only the bonfire mage does. */
export type BonfireAction =
  | (Underway & { readonly kind: "spark"; readonly combo: ComboStep })
  | (Underway & { readonly kind: "hearthCall"; readonly target: GroundPoint })
  | (Underway & { readonly kind: "flameLane" })
  | (Underway & { readonly kind: "emberCloak" })
  | (Underway & { readonly kind: "meteorCall"; readonly target: GroundPoint });

const BONFIRE_ACTIONS: ReadonlySet<string> = new Set<BonfireAction["kind"]>([
  "spark",
  "hearthCall",
  "flameLane",
  "emberCloak",
  "meteorCall",
]);

export function isBonfireAction(action: { readonly kind: string }): action is BonfireAction {
  return BONFIRE_ACTIONS.has(action.kind);
}

/** A skill holds the body until it did its part, and then everything else may follow. */
function skillTiming(worksAt: number, restsAt: number, seconds: number): MoveTiming {
  return { seconds, cutAt: worksAt, restsAt, swingsAt: restsAt };
}

export function bonfireTimingOf(action: BonfireAction): MoveTiming {
  switch (action.kind) {
    case "spark":
      return { seconds: SPARK.seconds, cutAt: 0, restsAt: SPARK.restsAt, swingsAt: Infinity };
    case "hearthCall":
      return skillTiming(HEARTH_CALL.callsAt, HEARTH_CALL.restsAt, HEARTH_CALL.seconds);
    case "flameLane":
      return skillTiming(FLAME_LANE.landsAt, FLAME_LANE.restsAt, FLAME_LANE.seconds);
    case "emberCloak":
      return skillTiming(EMBER_CLOAK.opensAt, EMBER_CLOAK.restsAt, EMBER_CLOAK.seconds);
    case "meteorCall":
      return skillTiming(METEOR_CALL.callsAt, METEOR_CALL.restsAt, METEOR_CALL.seconds);
  }
}
