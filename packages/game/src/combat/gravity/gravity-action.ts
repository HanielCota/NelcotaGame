import type { GroundPoint } from "../../geometry/shapes";
import { STEP_SECONDS, stepsIn, type Underway } from "../../time";
import type { ComboStep, MoveTiming } from "../skills";
import {
  ARCANE_MIRROR,
  ARCANE_SHOT,
  COLLAPSE,
  CRUSH,
  HURL,
  LEVITATION,
  MIRROR_RETURN,
  REPULSION,
  SLAM,
} from "./gravity-skills";

/** What only the gravity mage does. */
export type GravityAction =
  | (Underway & { readonly kind: "arcaneShot"; readonly combo: ComboStep })
  | (Underway & {
      readonly kind: "levitation";
      /** Who he chose, by its name, or null for something of the ground. */
      readonly foe: string | null;
      /** Where it falls if he lets go now. */
      readonly target: GroundPoint;
      /** How many times he already hit the ground with it, and the step when the last one started. */
      readonly slams: number;
      readonly slamAt: number;
    })
  /** He lets go of what was floating. */
  | (Underway & { readonly kind: "hurl"; readonly target: GroundPoint })
  | (Underway & { readonly kind: "repulsion" })
  | (Underway & { readonly kind: "arcaneMirror" })
  | (Underway & { readonly kind: "mirrorReturn" })
  /** Everybody floats, and he still chooses the place. */
  | (Underway & { readonly kind: "collapse"; readonly target: GroundPoint })
  /** The hand closes. */
  | (Underway & { readonly kind: "crush"; readonly target: GroundPoint });

export type Levitation = Extract<GravityAction, { kind: "levitation" }>;

const GRAVITY_ACTIONS: ReadonlySet<string> = new Set<GravityAction["kind"]>([
  "arcaneShot",
  "levitation",
  "hurl",
  "repulsion",
  "arcaneMirror",
  "mirrorReturn",
  "collapse",
  "crush",
]);

export function isGravityAction(action: { readonly kind: string }): action is GravityAction {
  return GRAVITY_ACTIONS.has(action.kind);
}

/** What did its part when it starts to rest. */
function gesture({ seconds, restsAt }: { seconds: number; restsAt: number }): MoveTiming {
  return { seconds, cutAt: restsAt, restsAt, swingsAt: restsAt };
}

export function gravityTimingOf(action: GravityAction): MoveTiming {
  switch (action.kind) {
    case "arcaneShot":
      return {
        seconds: ARCANE_SHOT.seconds,
        cutAt: 0,
        restsAt: ARCANE_SHOT.restsAt,
        swingsAt: Infinity,
      };

    case "levitation":
      // Another move lets it fall. Walking does not, and neither does the attack, which slams.
      return {
        seconds: LEVITATION.seconds,
        cutAt: LEVITATION.liftsAt,
        restsAt: Infinity,
        swingsAt: Infinity,
      };

    case "collapse": {
      const { seconds } = COLLAPSE;

      return { seconds, cutAt: seconds, restsAt: seconds, swingsAt: seconds };
    }

    case "hurl":
      return gesture(HURL);
    case "repulsion":
      return gesture(REPULSION);
    case "arcaneMirror":
      return gesture(ARCANE_MIRROR);
    case "mirrorReturn":
      return gesture(MIRROR_RETURN);
    case "crush":
      return gesture(CRUSH);
  }
}

/** Seconds since the last slam started, or null when there was none. */
export function slamSecondsOf({ steps, slams, slamAt }: Levitation): number | null {
  return slams === 0 ? null : (steps - slamAt) * STEP_SECONDS;
}

/** If what floats touches the ground in this step. */
export function isSlamming({ steps, slams, slamAt }: Levitation): boolean {
  return slams > 0 && steps - slamAt === stepsIn(SLAM.fallsFor);
}

/** If he may hit the ground with it now. */
export function canSlam(action: Levitation): boolean {
  const since = slamSecondsOf(action);
  const isUp = action.steps >= stepsIn(LEVITATION.liftsAt + LEVITATION.risesFor);

  return isUp && action.slams < SLAM.most && (since === null || since >= SLAM.seconds);
}
