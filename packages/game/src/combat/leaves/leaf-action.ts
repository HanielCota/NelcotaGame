import type { GroundPoint } from "../../geometry/shapes";
import type { Underway } from "../../time";
import type { MoveTiming } from "../skills";
import {
  CELESTIAL_BLAST,
  CONJURED_SWORD,
  CRUCIFIXION,
  EMPEROR,
  EXECUTION,
  EXTERMINATION,
  FINAL_CUT,
  FLASH_STEP,
  LEAF_CONTROL,
  LEAF_RECALL,
  LEAF_RELEASE,
  LEAF_WAVE,
  LIGHT_PRISON,
  NOBLE_CUTS,
  type NobleStep,
  PRIDE,
  REBUILD,
  SENTENCE,
  SPIRIT_DANCE,
  SUPREME_RELEASE,
  SWORD_ARENA,
  WHITE_RAY,
} from "./leaf-skills";

/** What the common attack throws when there is no blade in his hand. */
export type LeafShot = "leafWave" | "seaWave" | "floatingBlade";

/** The ones that take him somewhere faster than the eye. */
export type LeafLeap = Extract<LeafAction, { from: GroundPoint }>;

/** What only the swordsman of the leaves does. */
export type LeafAction =
  | (Underway & {
      readonly kind: "nobleCut";
      readonly combo: NobleStep;
      /** The step forward that goes with it. */
      readonly meters: number;
      /** Nobody hurt him for a while, and his blades are faster. */
      readonly isQuick: boolean;
    })
  | (Underway & { readonly kind: "leafVolley"; readonly shot: LeafShot; readonly isQuick: boolean })
  | (Underway & {
      readonly kind:
        | "whiteRay"
        | "leafRelease"
        | "leafRebuild"
        | "leafRecall"
        | "supremeRelease"
        | "swordArena"
        | "conjuredCut"
        | "emperorRise"
        | "finalCut";
    })
  | (Underway & {
      readonly kind:
        "lightPrison" | "celestialBlast" | "extermination" | "crucifixion" | "sentence";
      readonly target: GroundPoint;
    })
  | (Underway & {
      readonly kind: "leafControl";
      /** Where the leaves are now. They go after the pointer. */
      readonly target: GroundPoint;
      readonly isStorm: boolean;
    })
  | (Underway & {
      readonly kind: "flashStep" | "spiritDance";
      readonly from: GroundPoint;
      readonly meters: number;
    })
  | (Underway & {
      readonly kind: "execution";
      readonly from: GroundPoint;
      readonly meters: number;
      /** Who he goes behind. */
      readonly foe: string;
    });

const LEAF_ACTIONS: ReadonlySet<string> = new Set<LeafAction["kind"]>([
  "nobleCut",
  "leafVolley",
  "whiteRay",
  "leafRelease",
  "leafRebuild",
  "leafRecall",
  "supremeRelease",
  "swordArena",
  "conjuredCut",
  "emperorRise",
  "finalCut",
  "lightPrison",
  "celestialBlast",
  "extermination",
  "crucifixion",
  "sentence",
  "leafControl",
  "flashStep",
  "spiritDance",
  "execution",
]);

export function isLeafAction(action: { readonly kind: string }): action is LeafAction {
  return LEAF_ACTIONS.has(action.kind);
}

/** A moment of an attack, which comes sooner when his blades are faster. */
export function paced({ isQuick }: { readonly isQuick: boolean }, seconds: number): number {
  return isQuick ? seconds / PRIDE.quickShare : seconds;
}

/** Another move may take its place, and walking ends it, only after it did its part. */
function skill({ seconds, restsAt }: { seconds: number; restsAt: number }): MoveTiming {
  return { seconds, cutAt: restsAt, restsAt, swingsAt: restsAt };
}

/** The body is already there, so whatever comes next may start. */
function leap({ seconds, arrivesAt }: { seconds: number; arrivesAt: number }): MoveTiming {
  return { seconds, cutAt: arrivesAt, restsAt: arrivesAt, swingsAt: arrivesAt };
}

const TIMINGS: Readonly<
  Record<Exclude<LeafAction["kind"], "nobleCut" | "leafVolley">, MoveTiming>
> = {
  whiteRay: { ...skill(WHITE_RAY), cutAt: WHITE_RAY.releasesAt },
  leafRelease: skill(LEAF_RELEASE),
  leafRebuild: skill(REBUILD),
  leafRecall: {
    seconds: LEAF_RECALL.seconds,
    cutAt: 0,
    restsAt: 0,
    swingsAt: 0,
  },
  supremeRelease: skill(SUPREME_RELEASE),
  swordArena: skill(SWORD_ARENA),
  conjuredCut: { ...skill(CONJURED_SWORD), cutAt: CONJURED_SWORD.landsAt },
  emperorRise: skill(EMPEROR),
  finalCut: skill(FINAL_CUT),
  lightPrison: { ...skill(LIGHT_PRISON), cutAt: LIGHT_PRISON.closesAt },
  celestialBlast: { ...skill(CELESTIAL_BLAST), cutAt: CELESTIAL_BLAST.burstsAt },
  extermination: { ...skill(EXTERMINATION), cutAt: EXTERMINATION.callsAt },
  crucifixion: { ...skill(CRUCIFIXION), cutAt: CRUCIFIXION.landsAt },
  sentence: skill(SENTENCE),
  // Only another move, or calling them back, ends it.
  leafControl: {
    seconds: Infinity,
    cutAt: LEAF_CONTROL.readyAt,
    restsAt: Infinity,
    swingsAt: LEAF_CONTROL.readyAt,
  },
  flashStep: leap(FLASH_STEP),
  spiritDance: leap(SPIRIT_DANCE),
  execution: skill(EXECUTION),
};

export function leafTimingOf(action: LeafAction): MoveTiming {
  if (action.kind === "nobleCut") {
    const { seconds, restsAt } = NOBLE_CUTS[action.combo];

    return {
      seconds: paced(action, seconds),
      cutAt: 0,
      restsAt: paced(action, restsAt),
      swingsAt: Infinity,
    };
  }

  if (action.kind === "leafVolley") {
    const { seconds, restsAt } = LEAF_WAVE;

    return {
      seconds: paced(action, seconds),
      cutAt: 0,
      restsAt: paced(action, restsAt),
      swingsAt: Infinity,
    };
  }

  return TIMINGS[action.kind];
}
