import type { GroundPoint } from "../../geometry/shapes";
import type { AilmentKind } from "../../players/vitals/ailments";
import { stepsIn } from "../../time";
import type { Foe } from "../foe";

/** Whoever sees the match later than this is judged as if they did not. */
export const MOST_LATE_STEPS = stepsIn(0.4);

/** A blow that has just landed, for who may be under it. */
export interface LandedBlow {
  readonly foe: Foe;
  readonly damage: number;
  /** What it takes from the most health of each person, in place of the damage. */
  readonly healthShare?: number | undefined;
  /** What it leaves on who it hurts, or null. */
  readonly ailment: AilmentKind | null;
  /** Takes some of the most health of who is already poisoned. */
  readonly sapsPoisoned?: true | undefined;
  readonly reaches: (body: GroundPoint) => boolean;
  /** Where something that flew there fell. Null for a body, or for what leaves the ground. */
  readonly thrownTo: GroundPoint | null;
}

interface WaitingBlow extends LandedBlow {
  readonly who: string;
  /** Steps since it landed. */
  readonly age: number;
}

/** How many steps in the past somebody sees the match. What makes no sense counts as the present. */
export function cleanDelay(steps: number): number {
  return Number.isFinite(steps) ? Math.min(Math.max(Math.trunc(steps), 0), MOST_LATE_STEPS) : 0;
}

/**
 * The page draws the enemies a little in the past, but the body of its person in the present. A blow
 * waits for that person to see it land, and only then looks at where they are. So who is out of the
 * mark when it fills up is never hurt, and who is inside always is.
 */
export class LateBlows {
  private waiting: WaitingBlow[] = [];

  add(who: string, blow: LandedBlow): void {
    this.waiting.push({ ...blow, who, age: 0 });
  }

  /** The blows that each one sees in this step. The others get one step older. */
  take(delayOf: (who: string) => number): (LandedBlow & { readonly who: string })[] {
    const seen = this.waiting.filter(({ who, age }) => age >= delayOf(who));

    this.waiting = this.waiting
      .filter((blow) => !seen.includes(blow))
      .map((blow) => ({ ...blow, age: blow.age + 1 }));

    return seen;
  }

  /** They left the place where the blows were going to land. */
  forget(who: string): void {
    this.waiting = this.waiting.filter((blow) => blow.who !== who);
  }
}
