import type { GroundPoint } from "../../geometry/shapes";
import type { Player } from "../../players/player";
import { stepsIn } from "../../time";
import { isNow } from "../action";
import { type Foe, gapTo } from "../foe";
import type { Strike } from "../strikes";
import { SEAL_CALL } from "./eclipse-skills";

/** The circle of the two moons, counted from when the scepter touches the ground. */
export const LUNAR_FIELD = {
  /** The moons meet, and only then the circle does something. */
  closesAt: 0.25,
  activeSeconds: 2,
  /** It fades for a moment, and does nothing anymore. */
  fadeSeconds: 0.35,
  reach: 3,
} as const;

const CLOSING_STEP = stepsIn(LUNAR_FIELD.closesAt);
const LAST_ACTIVE_STEP = CLOSING_STEP + stepsIn(LUNAR_FIELD.activeSeconds);
const LAST_STEP = LAST_ACTIVE_STEP + stepsIn(LUNAR_FIELD.fadeSeconds);

export interface LunarField extends GroundPoint {
  readonly id: string;
  /** Who called it. */
  readonly owner: string;
  readonly steps: number;
}

/** What only the match has to know about it. */
export interface OpenField extends LunarField {
  /** The names of who it already sealed. */
  readonly sealed: readonly string[];
}

/** Where the scepter opens a circle in this step, or null. */
export function calledField({ action }: Pick<Player, "action">): GroundPoint | null {
  return action.kind === "lunarSeal" && isNow(action, SEAL_CALL.callsAt) ? action.target : null;
}

/** Null when it is over. */
export function stepLunarField(field: OpenField): OpenField | null {
  const steps = field.steps + 1;

  return steps >= LAST_STEP ? null : { ...field, steps };
}

/** Who is inside a circle that works. The slowness lasts only while they are there. */
export function caughtBy(field: LunarField, foes: readonly Foe[]): Foe[] {
  const isActive = field.steps >= CLOSING_STEP && field.steps < LAST_ACTIVE_STEP;

  return isActive ? foes.filter((foe) => gapTo(field, foe) <= LUNAR_FIELD.reach) : [];
}

/** The moons meet. It hurts nobody, and tells the page when to draw and to play it. */
export function closeMoons({ steps, x, z }: LunarField): Strike | null {
  return steps === CLOSING_STEP
    ? { kind: "lunarSeal", from: { x, z }, to: { x, z }, hits: [] }
    : null;
}
