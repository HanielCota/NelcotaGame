import { BoxGeometry, SphereGeometry, TorusGeometry } from "three";

import { dye } from "../../../drawing/shapes/dye";
import type { Point } from "../../../drawing/shapes/limb";
import type { BodyPart } from "./made-body";

interface Eyes {
  /** The middle of the left eye. The other one is its mirror. */
  readonly at: Point;
  readonly radius: number;
  readonly color?: string;
}

const INK = "#2a1712";

/** Two eyes that already chose who to look at, under brows that go down to the nose. */
export function createEyes({ at: [x, y, z], radius, color = "#fffbe8" }: Eyes): BodyPart[] {
  return [1, -1].flatMap((side) => [
    {
      bone: "head" as const,
      shape: dye(new SphereGeometry(radius, 14, 10).scale(1, 1.1, 0.6), color).translate(
        x * side,
        y,
        z,
      ),
    },
    {
      bone: "head" as const,
      shape: dye(new SphereGeometry(radius * 0.48, 10, 8).scale(1, 1.25, 0.5), INK).translate(
        (x - radius * 0.2) * side,
        y - radius * 0.08,
        z + radius * 0.5,
      ),
    },
    {
      bone: "head" as const,
      shape: dye(new BoxGeometry(radius * 2.5, radius * 0.5, radius * 0.7), INK)
        .rotateZ(0.42 * side)
        .translate(x * side, y + radius * 1.02, z + radius * 0.3),
    },
  ]);
}

/** The seed of the cashew: a thick bow, with its back up. */
export function createNut(radius: number, color: string) {
  return dye(new TorusGeometry(radius, radius * 0.52, 9, 16, Math.PI * 1.15), color);
}
