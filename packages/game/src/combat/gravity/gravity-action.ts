import type { GroundPoint } from "../../geometry/shapes";
import type { Underway } from "../../time";
import type { ComboStep, MoveTiming } from "../skills";
import { ARCANE_MIRROR, ARCANE_SHOT, COLLAPSE, CRUSH, HURL, REPULSION } from "./gravity-skills";

/** What only the gravity mage does. */
export type GravityAction =
  | (Underway & { readonly kind: "arcaneShot"; readonly combo: ComboStep })
  /** The wand follows what floats. What it is, and where, is in `carried` of who holds it. */
  | (Underway & { readonly kind: "levitation" })
  /** He throws what was floating. */
  | (Underway & { readonly kind: "hurl"; readonly target: GroundPoint })
  | (Underway & { readonly kind: "repulsion" })
  | (Underway & { readonly kind: "arcaneMirror" })
  /** Everybody floats, and goes to the place that he points at. */
  | (Underway & { readonly kind: "collapse"; readonly target: GroundPoint })
  /** The hand closes. */
  | (Underway & { readonly kind: "crush"; readonly target: GroundPoint });

const GRAVITY_ACTIONS: ReadonlySet<string> = new Set<GravityAction["kind"]>([
  "arcaneShot",
  "levitation",
  "hurl",
  "repulsion",
  "arcaneMirror",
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
      // Any other move takes its place, and it comes back by itself while something floats.
      return { seconds: Infinity, cutAt: 0, restsAt: Infinity, swingsAt: 0 };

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
    case "crush":
      return gesture(CRUSH);
  }
}
