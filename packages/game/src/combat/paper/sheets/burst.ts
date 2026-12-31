import type { GroundPoint } from "../../../geometry/shapes";
import { type Foe, gapTo } from "../../foe";
import type { Strike, StrikeKind } from "../../strikes";

interface Blast {
  readonly kind: StrikeKind;
  readonly reach: number;
  readonly damage: number;
}

/** What blows up in a place, and hurts everybody around it in the same way. */
export function burstAt(
  { x, z }: GroundPoint,
  { kind, reach, damage }: Blast,
  foes: readonly Foe[],
): Strike {
  const here = { x, z };

  return {
    kind,
    from: here,
    to: here,
    hits: foes.filter((foe) => gapTo(here, foe) <= reach).map((foe) => ({ foe, damage })),
  };
}

/** Who is closest to a place, and not farther than this. */
export function nearestFoe(
  place: GroundPoint,
  foes: readonly Foe[],
  sight: number,
): Foe | undefined {
  let nearest: Foe | undefined;
  let least = sight;

  for (const foe of foes) {
    const gap = gapTo(place, foe);

    if (gap <= least) {
      nearest = foe;
      least = gap;
    }
  }

  return nearest;
}
