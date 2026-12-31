import { smoothstep } from "../geometry/blend";
import type { GroundPoint, Placement } from "../geometry/shapes";
import { BRIDGE } from "../map/landmarks";
import { type LandName, landNameAt } from "../map/lands/land";
import { landAt, LANDS, metersFromMiddle } from "../map/lands/lands";
import { groundHeightAt } from "../map/terrain";
import type { Deck } from "../map/waters";

/** The feet stay this far from the edge of the planks. */
export const EDGE_METERS = 0.25;

/** The planks of the bridge, measured in its model: an arch from one shore to the other. */
export const ARCH = { halfLength: 3.7, halfWidth: 1.45, endMeters: 0.76, middleMeters: 1.37 };
export const RAMP_METERS = 0.9;

/** Water up to the knees slows nobody. Deeper than this, nobody enters. */
export const DEEPEST_STEP_METERS = 0.42;

/** Lower than any ground, where there are no planks to stand on. */
const NO_FLOOR = Number.NEGATIVE_INFINITY;

/** A deck seen from its first plank. */
interface LaidDeck {
  place: Placement;
  length: number;
  halfWidth: number;
  height: number;
}

function layDeck({ from, to, halfWidth, height }: Deck): LaidDeck {
  const [lengthX, lengthZ] = [to.x - from.x, to.z - from.z];

  return {
    place: { x: from.x, z: from.z, turn: -Math.atan2(lengthZ, lengthX) },
    length: Math.hypot(lengthX, lengthZ),
    halfWidth,
    height,
  };
}

const DECKS: Readonly<Record<LandName, readonly LaidDeck[]>> = {
  meadow: LANDS.meadow.decks.map(layDeck),
  beach: LANDS.beach.decks.map(layDeck),
  backlands: LANDS.backlands.decks.map(layDeck),
  heart: LANDS.heart.decks.map(layDeck),
};

/** Where a point of the map is for someone who looks from inside a thing that stands on it. */
export function seenFrom({ x, z, turn = 0 }: Placement, point: GroundPoint): GroundPoint {
  const awayX = point.x - x;
  const awayZ = point.z - z;

  return {
    x: awayX * Math.cos(turn) - awayZ * Math.sin(turn),
    z: awayX * Math.sin(turn) + awayZ * Math.cos(turn),
  };
}

/** The planks end straight, so what is past the last one is not a floor, however close it is. */
function deckHeightAt({ place, length, halfWidth, height }: LaidDeck, point: GroundPoint): number {
  const { x: along, z: across } = seenFrom(place, point);
  const isOnPlanks =
    along > EDGE_METERS &&
    along < length - EDGE_METERS &&
    Math.abs(across) < halfWidth - EDGE_METERS;

  return isOnPlanks ? height : NO_FLOOR;
}

function bridgeHeightAt(point: GroundPoint): number {
  const { x: along, z: across } = seenFrom(BRIDGE, point);
  const pastTheEnd = Math.abs(along) - ARCH.halfLength;

  if (Math.abs(across) > ARCH.halfWidth || pastTheEnd > RAMP_METERS) {
    return NO_FLOOR;
  }

  const share = Math.min(Math.abs(along) / ARCH.halfLength, 1);
  const arch = ARCH.middleMeters - (ARCH.middleMeters - ARCH.endMeters) * share * share;
  const climb = 1 - smoothstep(pastTheEnd, -RAMP_METERS / 2, RAMP_METERS);

  return arch * climb + BRIDGE.y;
}

/** The height of what is under the feet, in meters: planks, a bridge, the ground or a bed of water. */
export function floorHeightAt(point: GroundPoint): number {
  let highest = Math.max(groundHeightAt(point.x, point.z), bridgeHeightAt(point));

  for (const deck of DECKS[landNameAt(point.x)]) {
    highest = Math.max(highest, deckHeightAt(deck, point));
  }

  return highest;
}

/** If someone can stand there. What blocks the way above the ground is in solids.ts. */
export function hasFloor(point: GroundPoint): boolean {
  return (
    metersFromMiddle(point) <= landAt(point).walkRadius &&
    floorHeightAt(point) > -DEEPEST_STEP_METERS
  );
}
