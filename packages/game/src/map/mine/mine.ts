import { spacedPoints } from "../../geometry/curve";
import { type GroundPoint, metersBetween, type Placement, pointsOf } from "../../geometry/shapes";

/** Each piece of the rails is as long as this, with one plank under it. */
const RAIL_METERS = 0.85;

/** Out of the mine, around the open floor where the Caju Dourado fights, and away to the east. */
const RAIL_WAY = spacedPoints(
  pointsOf([
    [34.4, -33.4],
    [34.4, -31.2],
    [33.2, -29.3],
    [30.6, -28.5],
    [27.8, -27.1],
    [26.3, -23.9],
    [27.5, -20.2],
    [30.9, -18],
    [35.6, -17.9],
    [39.6, -19.6],
    [44.4, -20.8],
    [52.4, -21.6],
  ]),
  RAIL_METERS,
);

const RAILS: readonly Placement[] = RAIL_WAY.slice(1).map((end, index) => {
  const start = RAIL_WAY[index] ?? end;

  return {
    x: (start.x + end.x) / 2,
    z: (start.z + end.z) / 2,
    turn: Math.atan2(end.x - start.x, end.z - start.z),
  };
});

/** The piece of the rails that is nearest to a place, so what stands there is straight on them. */
function onRails(place: GroundPoint): Placement {
  return RAILS.reduce(
    (best, rail) => (metersBetween(rail, place) < metersBetween(best, place) ? rail : best),
    { x: Infinity, z: Infinity },
  );
}

/** What the Caju Dourado and his gang left around the mine. Nothing tall stands in the south. */
export const MINE_THINGS = {
  mineMouth: [{ x: 34.4, z: -32.5 }],
  rail: RAILS,
  // It only stands there: nobody pushes it.
  goldCart: [onRails({ x: 26.3, z: -24.6 })],
  dynamite: [
    { x: 41.3, z: -23, turn: -0.3 },
    { x: 24.8, z: -18.7, turn: 0.4 },
  ],
  goldPile: [
    { x: 40.8, z: -31.3, scale: 1.1 },
    { x: 42.3, z: -25.6, turn: 1.9 },
    { x: 38.7, z: -16.9, turn: 3.6, scale: 0.8 },
  ],
  wantedPoster: [
    { x: 23.2, z: -23.4, turn: 0.15 },
    { x: 32.4, z: -15.4, turn: -0.12 },
  ],
} satisfies Record<string, readonly Placement[]>;
