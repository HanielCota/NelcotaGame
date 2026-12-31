import type { GroundPoint } from "../../geometry/shapes";
import type { Underway } from "../../time";
import type { ComboStep, MoveTiming } from "../skills";
import {
  BOMB_THROW,
  BUTTERFLY_CALL,
  CLONE_CALL,
  DETONATION,
  OCEAN_CALL,
  ORIGAMI_BODY,
  SHEET_DANCE,
  STAR_THROW,
  WHITE_BURIAL,
} from "./paper-skills";

/** What only the paper angel does. */
export type PaperAction =
  | (Underway & { readonly kind: "starThrow"; readonly combo: ComboStep })
  | (Underway & {
      readonly kind: "butterflyCall" | "cloneCall";
      /** Who is closest to this place is the first one that they go after. */
      readonly target: GroundPoint;
    })
  /** On this foe, or only on the place when nobody is there. */
  | (Underway & {
      readonly kind: "whiteBurial" | "bombThrow";
      readonly target: GroundPoint;
      readonly foe: string | null;
    })
  | (Underway & { readonly kind: "sheetDance" | "detonation" | "oceanCall" })
  /** What would have been his fall. Nobody asks for it. */
  | (Underway & { readonly kind: "paperSwarm" });

const PAPER_ACTIONS: ReadonlySet<string> = new Set<PaperAction["kind"]>([
  "starThrow",
  "butterflyCall",
  "cloneCall",
  "whiteBurial",
  "bombThrow",
  "sheetDance",
  "detonation",
  "oceanCall",
  "paperSwarm",
]);

export function isPaperAction(action: { readonly kind: string }): action is PaperAction {
  return PAPER_ACTIONS.has(action.kind);
}

/** When the last star of a throw leaves his hand. */
export function lastStarAt(combo: ComboStep): number {
  return STAR_THROW.releasesAt + (STAR_THROW.stars[combo] - 1) * STAR_THROW.secondsPerStar;
}

/** What did its part when it starts to rest. */
function gesture({ seconds, restsAt }: { seconds: number; restsAt: number }): MoveTiming {
  return { seconds, cutAt: restsAt, restsAt, swingsAt: restsAt };
}

export function paperTimingOf(action: PaperAction): MoveTiming {
  switch (action.kind) {
    case "starThrow":
      return {
        seconds: STAR_THROW.seconds[action.combo],
        cutAt: 0,
        restsAt: lastStarAt(action.combo),
        swingsAt: Infinity,
      };
    case "butterflyCall":
      return gesture(BUTTERFLY_CALL);
    case "cloneCall":
      return gesture(CLONE_CALL);
    case "whiteBurial":
      return gesture(WHITE_BURIAL);
    case "detonation":
      return gesture(DETONATION);
    case "oceanCall":
      return gesture(OCEAN_CALL);
    case "bombThrow": {
      const { seconds, throwsAt } = BOMB_THROW;

      return { seconds, cutAt: throwsAt, restsAt: Infinity, swingsAt: seconds };
    }

    case "sheetDance": {
      const { seconds, readyAt } = SHEET_DANCE;

      return { seconds, cutAt: readyAt, restsAt: Infinity, swingsAt: readyAt };
    }

    case "paperSwarm":
      return {
        seconds: ORIGAMI_BODY.swarmSeconds,
        cutAt: Infinity,
        restsAt: Infinity,
        swingsAt: Infinity,
      };
  }
}
