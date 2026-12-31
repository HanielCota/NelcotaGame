import type { GroundPoint } from "../../geometry/shapes";
import type { Underway } from "../../time";
import type { ComboStep, MoveTiming } from "../skills";
import { CONSTELLATION, DART, SEAL_CALL, TOTAL_ECLIPSE, UMBRAL_STEP } from "./eclipse-skills";

/** What only the eclipse mage does. */
export type EclipseAction =
  | (Underway & { readonly kind: "astralDart"; readonly combo: ComboStep })
  | (Underway & { readonly kind: "lunarSeal"; readonly target: GroundPoint })
  /** The target is where she aimed, which chooses who the crystals go to first. */
  | (Underway & { readonly kind: "constellation"; readonly target: GroundPoint })
  /** Who has nowhere to go slides back, and still looks at the danger. */
  | (Underway & {
      readonly kind: "umbralStep";
      readonly isBack: boolean;
      /** Where she was, and where the hole opens. */
      readonly from: GroundPoint;
    })
  | (Underway & { readonly kind: "totalEclipse" });

const ECLIPSE_ACTIONS: ReadonlySet<string> = new Set<EclipseAction["kind"]>([
  "astralDart",
  "lunarSeal",
  "constellation",
  "umbralStep",
  "totalEclipse",
]);

export function isEclipseAction(action: { readonly kind: string }): action is EclipseAction {
  return ECLIPSE_ACTIONS.has(action.kind);
}

export function eclipseTimingOf(action: EclipseAction): MoveTiming {
  switch (action.kind) {
    case "astralDart":
      return { seconds: DART.seconds, cutAt: 0, restsAt: DART.restsAt, swingsAt: Infinity };

    case "lunarSeal": {
      const { seconds, callsAt, restsAt } = SEAL_CALL;

      return { seconds, cutAt: callsAt, restsAt, swingsAt: restsAt };
    }

    case "constellation": {
      const { seconds, restsAt } = CONSTELLATION;

      return { seconds, cutAt: restsAt, restsAt, swingsAt: restsAt };
    }

    case "umbralStep": {
      const { seconds, restsAt } = UMBRAL_STEP;

      return { seconds, cutAt: restsAt, restsAt, swingsAt: restsAt };
    }

    case "totalEclipse": {
      const { seconds } = TOTAL_ECLIPSE;

      return { seconds, cutAt: seconds, restsAt: seconds, swingsAt: seconds };
    }
  }
}
