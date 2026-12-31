import type { GroundPoint } from "../../../geometry/shapes";
import type { DrawnBeast } from "./drawing";

/** An animal of paper that runs by itself. The ox that he rides goes with his body instead. */
export interface Beast extends GroundPoint {
  readonly id: string;
  readonly owner: string;
  readonly beast: DrawnBeast;
  readonly heading: number;
  readonly steps: number;
  /** It came back from a drawing: it hurts less, and leaves no other one. */
  readonly isRisen: boolean;
  /** The name of who it goes to, or null when it goes only to a place. */
  readonly foe: string | null;
  readonly target: GroundPoint;
}
