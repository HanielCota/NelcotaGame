import type { GroundPoint } from "../../geometry/shapes";
import type { ComboStep } from "../skills";
import { RAIN_SHOT, SHOTS, SUN_SHOT } from "./bow-skills";
import { FROST_LEAP, ICE_VOLLEY } from "./ice-skills";

interface Underway {
  /** Steps since it started. */
  readonly steps: number;
}

/** What only a bow does. */
export type BowAction =
  | (Underway & { readonly kind: "shot"; readonly combo: ComboStep })
  | (Underway & { readonly kind: "arrowRain"; readonly target: GroundPoint })
  | (Underway & { readonly kind: "sunShot" })
  | (Underway & { readonly kind: "iceVolley" })
  | (Underway & { readonly kind: "frostLeap" });

const BOW_ACTIONS: ReadonlySet<string> = new Set<BowAction["kind"]>([
  "shot",
  "arrowRain",
  "sunShot",
  "iceVolley",
  "frostLeap",
]);

export function isBowAction(action: { readonly kind: string }): action is BowAction {
  return BOW_ACTIONS.has(action.kind);
}

/** The moments of one move, in seconds from its start. */
interface BowTiming {
  readonly seconds: number;
  /** From here on, a skill or a roll may take its place. */
  readonly cutAt: number;
  /** From here on, walking ends it. */
  readonly restsAt: number;
  /** From here on, the next shot may start. */
  readonly shootsAt: number;
}

export function bowTimingOf(action: BowAction): BowTiming {
  switch (action.kind) {
    case "shot": {
      const { seconds, restsAt } = SHOTS[action.combo];

      return { seconds, cutAt: 0, restsAt, shootsAt: Infinity };
    }

    case "arrowRain": {
      const { seconds, releasesAt, restsAt } = RAIN_SHOT;

      return { seconds, cutAt: releasesAt, restsAt, shootsAt: restsAt };
    }

    case "frostLeap": {
      const { seconds, landsAt, restsAt } = FROST_LEAP;

      return { seconds, cutAt: landsAt, restsAt, shootsAt: landsAt };
    }

    case "sunShot": {
      const { seconds, releasesAt, restsAt } = SUN_SHOT;

      return { seconds, cutAt: releasesAt, restsAt, shootsAt: restsAt };
    }

    case "iceVolley": {
      const { seconds, cutAt, restsAt } = ICE_VOLLEY;

      return { seconds, cutAt, restsAt, shootsAt: restsAt };
    }
  }
}
