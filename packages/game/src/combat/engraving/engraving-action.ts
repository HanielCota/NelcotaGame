import type { GroundPoint } from "../../geometry/shapes";
import type { Underway } from "../../time";
import type { ComboStep, MoveTiming } from "../skills";
import { GOUGE_CUT, JAGUAR_CALL, OX_RIDE, PAGE_FOLD, PEACOCK_CALL } from "./engraving-skills";

/** What only the engraver does. */
export type EngravingAction =
  | (Underway & { readonly kind: "gougeCut"; readonly combo: ComboStep })
  /** The jaguar leaps on this foe, or only on the place when nobody is there. */
  | (Underway & {
      readonly kind: "jaguarCall";
      readonly target: GroundPoint;
      readonly foe: string | null;
    })
  | (Underway & { readonly kind: "oxRide" })
  | (Underway & { readonly kind: "pageFold" })
  | (Underway & { readonly kind: "peacockCall"; readonly target: GroundPoint });

const ENGRAVING_ACTIONS: ReadonlySet<string> = new Set<EngravingAction["kind"]>([
  "gougeCut",
  "jaguarCall",
  "oxRide",
  "pageFold",
  "peacockCall",
]);

export function isEngravingAction(action: { readonly kind: string }): action is EngravingAction {
  return ENGRAVING_ACTIONS.has(action.kind);
}

/** What did its part when it starts to rest. */
function gesture({ seconds, restsAt }: { seconds: number; restsAt: number }): MoveTiming {
  return { seconds, cutAt: restsAt, restsAt, swingsAt: restsAt };
}

export function engravingTimingOf(action: EngravingAction): MoveTiming {
  switch (action.kind) {
    case "gougeCut": {
      const { seconds, restsAt } = GOUGE_CUT;

      return { seconds, cutAt: 0, restsAt, swingsAt: Infinity };
    }

    case "oxRide": {
      const { seconds, readyAt } = OX_RIDE;

      // Any other move jumps off too. Only walking does not, because the walk also steers.
      return { seconds, cutAt: readyAt, restsAt: Infinity, swingsAt: readyAt };
    }

    case "pageFold": {
      const { flatFor, restsAfter, leavesAfter } = PAGE_FOLD;

      return gesture({ seconds: flatFor + leavesAfter, restsAt: flatFor + restsAfter });
    }

    case "jaguarCall":
      return gesture(JAGUAR_CALL);
    case "peacockCall":
      return gesture(PEACOCK_CALL);
  }
}
