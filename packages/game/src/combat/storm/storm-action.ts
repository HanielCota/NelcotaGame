import type { GroundPoint } from "../../geometry/shapes";
import type { Underway } from "../../time";
import type { MoveTiming } from "../skills";
import {
  ASCENSION,
  DIVINE_SPEED,
  JUDGEMENT,
  MARK_JUMP,
  MARKED_DAGGER,
  MASSACRE,
  STORM_CUTS,
  STORM_EXECUTION,
  STORM_RETURN,
  type StormStep,
  THUNDER_TOP,
} from "./storm-skills";

export type TopStage = 0 | 1 | 2;

/** What only the runner of the storm does. */
export type StormAction =
  | (Underway & {
      readonly kind: "stormCut";
      readonly combo: StormStep;
      /** The step forward that goes with it. */
      readonly meters: number;
      /** The jumps made his arms faster. */
      readonly isQuick: boolean;
    })
  | (Underway & { readonly kind: "daggerThrow" | "topCall" | "ascension" })
  | (Underway & {
      readonly kind: "thunderTop";
      readonly from: GroundPoint;
      readonly stage: TopStage;
      /** He jumped with it in the hand. */
      readonly isJumped: boolean;
    })
  | (Underway & {
      readonly kind: "markJump";
      readonly from: GroundPoint;
      readonly target: GroundPoint;
      /** Who had the mark, or null for a dagger on the ground or in the air. */
      readonly foe: string | null;
    })
  | (Underway & {
      readonly kind: "stormReturn";
      readonly from: GroundPoint;
      readonly target: GroundPoint;
    })
  | (Underway & {
      readonly kind: "stormExecution";
      /** Who he cuts, in this order. In the massacre he starts again after the last one. */
      readonly foes: readonly string[];
      readonly isMassacre: boolean;
    })
  | (Underway & { readonly kind: "judgement"; readonly target: GroundPoint });

const STORM_ACTIONS: ReadonlySet<string> = new Set<StormAction["kind"]>([
  "stormCut",
  "daggerThrow",
  "topCall",
  "ascension",
  "thunderTop",
  "markJump",
  "stormReturn",
  "stormExecution",
  "judgement",
]);

export function isStormAction(action: { readonly kind: string }): action is StormAction {
  return STORM_ACTIONS.has(action.kind);
}

/** The top only appears in the hand, and holds nobody back. */
export const TOP_CALL = { seconds: 0.18 } as const;

/** After the last cut of an execution, before he is free. */
const EXECUTION_END = 0.24;

/** A moment of a cut, which comes sooner when his arms are faster. */
export function quickened({ isQuick }: { readonly isQuick: boolean }, seconds: number): number {
  return isQuick ? seconds / DIVINE_SPEED.attackShare : seconds;
}

type Execution = Pick<Extract<StormAction, { kind: "stormExecution" }>, "foes" | "isMassacre">;

/** How many cuts an execution has, and the time from one to the next. */
export function cutsOf({ foes, isMassacre }: Execution): { cuts: number; secondsPerCut: number } {
  return isMassacre
    ? MASSACRE
    : { cuts: foes.length, secondsPerCut: STORM_EXECUTION.secondsPerCut };
}

/** When a cut of an execution lands, in seconds. */
export function executionCutAt(execution: Execution, cut: number): number {
  return STORM_EXECUTION.startsAt + cut * cutsOf(execution).secondsPerCut;
}

/** Another move may take its place, and walking ends it, only after it did its part. */
function skill({ seconds, restsAt }: { seconds: number; restsAt: number }): MoveTiming {
  return { seconds, cutAt: restsAt, restsAt, swingsAt: restsAt };
}

const TIMINGS: Readonly<
  Record<Exclude<StormAction["kind"], "stormCut" | "stormExecution">, MoveTiming>
> = {
  daggerThrow: { ...skill(MARKED_DAGGER), cutAt: MARKED_DAGGER.releasesAt },
  topCall: { seconds: TOP_CALL.seconds, cutAt: 0, restsAt: 0, swingsAt: TOP_CALL.seconds },
  ascension: skill(ASCENSION),
  thunderTop: { ...skill(THUNDER_TOP), cutAt: THUNDER_TOP.landsAt },
  markJump: { ...skill(MARK_JUMP), cutAt: MARK_JUMP.arrivesAt, swingsAt: MARK_JUMP.arrivesAt },
  stormReturn: skill({ seconds: STORM_RETURN.seconds, restsAt: STORM_RETURN.arrivesAt }),
  judgement: skill(JUDGEMENT),
};

export function stormTimingOf(action: StormAction): MoveTiming {
  if (action.kind === "stormCut") {
    const { seconds, restsAt } = STORM_CUTS[action.combo];

    return {
      seconds: quickened(action, seconds),
      cutAt: 0,
      restsAt: quickened(action, restsAt),
      swingsAt: Infinity,
    };
  }

  if (action.kind === "stormExecution") {
    const lastAt = executionCutAt(action, cutsOf(action).cuts - 1);

    return skill({ seconds: lastAt + EXECUTION_END, restsAt: lastAt });
  }

  return TIMINGS[action.kind];
}
