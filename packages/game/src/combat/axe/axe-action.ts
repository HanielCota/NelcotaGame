import type { GroundPoint } from "../../geometry/shapes";
import type { Underway } from "../../time";
import type { ComboStep, MoveTiming } from "../skills";
import { AXE_THROW, BAT_CALL, BAT_POUNCE, CLEAVES, NIGHTFALL } from "./axe-skills";

/** What only the bat axe does. */
export type AxeAction =
  | (Underway & {
      readonly kind: "cleave";
      readonly combo: ComboStep;
      /** The step forward that goes with it. */
      readonly meters: number;
    })
  | (Underway & { readonly kind: "axeThrow" })
  | (Underway & {
      readonly kind: "batPounce";
      readonly from: GroundPoint;
      readonly meters: number;
    })
  | (Underway & { readonly kind: "batCall" })
  | (Underway & { readonly kind: "nightfall" });

const AXE_ACTIONS: ReadonlySet<string> = new Set<AxeAction["kind"]>([
  "cleave",
  "axeThrow",
  "batPounce",
  "batCall",
  "nightfall",
]);

export function isAxeAction(action: { readonly kind: string }): action is AxeAction {
  return AXE_ACTIONS.has(action.kind);
}

export function axeTimingOf(action: AxeAction): MoveTiming {
  switch (action.kind) {
    case "cleave": {
      const { seconds, restsAt } = CLEAVES[action.combo];

      return { seconds, cutAt: 0, restsAt, swingsAt: Infinity };
    }

    case "axeThrow": {
      const { seconds, releasesAt, restsAt } = AXE_THROW;

      return { seconds, cutAt: releasesAt, restsAt, swingsAt: restsAt };
    }

    case "batPounce": {
      const { seconds, landsAt, restsAt } = BAT_POUNCE;

      return { seconds, cutAt: landsAt, restsAt, swingsAt: restsAt };
    }

    case "batCall": {
      const { seconds, callsAt, restsAt } = BAT_CALL;

      return { seconds, cutAt: callsAt, restsAt, swingsAt: callsAt };
    }

    case "nightfall": {
      const { seconds, landsAt, restsAt } = NIGHTFALL;

      return { seconds, cutAt: landsAt, restsAt, swingsAt: restsAt };
    }
  }
}
