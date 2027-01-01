import { disc, type GroundArea, type GroundLine, pointsOf } from "../geometry/shapes";

/** Wide enough for a group side by side. */
const MAIN_HALF_WIDTH = 1.7;
const SIDE_HALF_WIDTH = 1.15;

/**
 * One trail goes from the ranch to the stone circle, and the others open from it like branches. The
 * narrow ones join their ends, so every place has two ways out and a group is never cornered.
 */
export const TRAILS: GroundLine[] = [
  // From the ranch to the stone circle.
  {
    halfWidth: MAIN_HALF_WIDTH,
    points: pointsOf([
      [0, 39],
      [1, 30],
      [5.5, 22],
      [3.5, 13],
      [-3, 5],
      [-2, -5],
      // Straight over the bridge, from one end to the other.
      [1.5, -11],
      [1.7, -19.8],
      [0.4, -22.6],
      [0, -28.6],
    ]),
  },
  // To the pier of the lagoon.
  {
    halfWidth: MAIN_HALF_WIDTH,
    points: pointsOf([
      [-3, 5],
      [-10, 3.5],
      [-20.4, 6.6],
    ]),
  },
  // To the marsh.
  {
    halfWidth: MAIN_HALF_WIDTH,
    points: pointsOf([
      [-10, 3.5],
      [-15, -6],
      [-21, -15],
      [-26, -22],
    ]),
  },
  // To the bandstand.
  {
    halfWidth: MAIN_HALF_WIDTH,
    points: pointsOf([
      [-2, -5],
      [8, -7.5],
      [17, -5],
      [24.5, -3.4],
    ]),
  },
  // From the marsh to the west side of the stone circle.
  {
    halfWidth: SIDE_HALF_WIDTH,
    points: pointsOf([
      [-26, -22],
      [-27.5, -28],
      [-23.5, -34],
      [-17, -37.2],
      [-9.6, -37.3],
    ]),
  },
  // From the bandstand to the east side of the stone circle.
  {
    halfWidth: SIDE_HALF_WIDTH,
    points: pointsOf([
      [21, -8],
      [18.6, -14],
      [20.6, -22],
      [20, -30],
      [16, -35.5],
      [9.6, -37],
    ]),
  },
  // From the bandstand to the mine, and from there to the trail of the stone circle.
  {
    halfWidth: SIDE_HALF_WIDTH,
    points: pointsOf([
      [25.8, -12],
      [28.4, -15.4],
      [31, -18.5],
    ]),
  },
  {
    halfWidth: SIDE_HALF_WIDTH,
    points: pointsOf([
      [27, -22.4],
      [24, -21.3],
      [20.4, -20.6],
    ]),
  },
  // From the bandstand to the quarry and back to the main trail.
  {
    halfWidth: SIDE_HALF_WIDTH,
    points: pointsOf([
      [24, -3],
      [21, 3],
      [18.4, 9],
      [18.4, 15],
      [20.8, 19.4],
      [18, 21.4],
      [13, 21.8],
      [5.2, 21.5],
    ]),
  },
  // Along the shore, from the pier to the ranch.
  {
    halfWidth: SIDE_HALF_WIDTH,
    points: pointsOf([
      [-15.5, 5.2],
      [-16.2, 11],
      [-18.6, 18],
      [-20.6, 25],
      [-18.6, 33.5],
      [-12, 38.6],
      [-3, 38.6],
    ]),
  },
  // Around the far side of the lagoon, by the watermill.
  {
    halfWidth: SIDE_HALF_WIDTH,
    points: pointsOf([
      [-27.5, -28],
      [-36, -24.5],
      [-43, -14.5],
      [-46.8, -3],
      [-47.6, 9],
      [-44.5, 20.5],
      [-33, 23.5],
      [-19.8, 22.5],
    ]),
  },
  // To the steps of the house.
  {
    halfWidth: SIDE_HALF_WIDTH,
    points: pointsOf([
      [-10.6, 38.6],
      [-11, 35.2],
    ]),
  },
  // To the door of the watermill.
  {
    halfWidth: SIDE_HALF_WIDTH,
    points: pointsOf([
      [-47.5, 8.4],
      [-44.6, 7.1],
      [-42.2, 6.8],
    ]),
  },
];

/** Round pieces of bare ground, joined to the trails. */
export const CLEARINGS: GroundArea[] = [
  // The yard of the ranch, from the campfire to the steps of the house.
  { x: 0.6, z: 37.6, radiusX: 8, radiusZ: 4.8 },
  { x: -8.8, z: 36.9, radiusX: 6.2, radiusZ: 3 },
  // The quarry, up to the foot of its steps, and its entrance.
  disc(33, 19.7, 10.6),
  disc(23, 20.2, 2.9),
  // In front of the mine, up to its rails.
  disc(33, -24.5, 8.6),
  disc(34.4, -30, 3),
  // The mud of the marsh, where no grass grows.
  { x: -24.6, z: -20.2, radiusX: 9.8, radiusZ: 6.9 },
  { x: 25.5, z: -6.9, radiusX: 6.8, radiusZ: 6.4 },
  disc(-46.6, 3, 2.6),
];
