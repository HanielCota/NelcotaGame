import { frameOf, type LandGround } from "./land";

const { round, oval, line } = frameOf("beach");

/** Wide enough for a group side by side. */
const MAIN_HALF_WIDTH = 1.8;
const SIDE_HALF_WIDTH = 1.2;

/** The dark water under the roots of the mangrove. */
export const MANGROVE = oval(25, -17.5, 11.4, 8.6);

/** The palms that close the coconut grove of the last fight. */
export const GROVE = round(-36, 3, 13);

/**
 * The sea closes the north, and the trails draw a circle between the village, the pier, the grove
 * and the dunes, with the coconut stand in its middle. Every place has two ways out.
 */
export const BEACH_GROUND: LandGround = {
  trails: [
    // From the village to the stand, and on to the grove.
    line(MAIN_HALF_WIDTH, [
      [34, 15],
      [25, 11],
      [13, 13.5],
      [0, 8],
      [-12, 9.5],
      [-22, 5.5],
      [-28, 4],
    ]),
    // From the stand to the pier.
    line(MAIN_HALF_WIDTH, [
      [0, 8],
      [-2, -3],
      [-6, -14],
      [-8, -28.6],
    ]),
    // From the village to the mangrove.
    line(MAIN_HALF_WIDTH, [
      [25, 11],
      [28, 1],
      [25.5, -9],
      [24, -17],
    ]),
    // Along the sea, from the mangrove to the pier and to the north of the grove.
    line(SIDE_HALF_WIDTH, [
      [24, -17],
      [15, -23],
      [4, -23.5],
      [-7, -23],
      [-18, -25],
      [-28, -20],
      [-31, -9],
    ]),
    // Over the dunes, from the village to the south of the grove.
    line(SIDE_HALF_WIDTH, [
      [34, 15],
      [31, 27],
      [18, 31],
      [6, 28],
      [-6, 33],
      [-19, 32],
      [-27, 24],
      [-31, 13],
    ]),
    // From the stand to the dunes.
    line(SIDE_HALF_WIDTH, [
      [0, 8],
      [3, 17],
      [6, 28],
    ]),
  ],
  clearings: [
    oval(34.6, 15, 8.6, 5.6), // the yard of the village
    oval(0, 7, 5.4, 4.6), // around the stand
    round(-36, 3, 11.6), // the floor of the grove
    oval(-7, -25.4, 7, 3.2), // before the pier
    oval(-6, 33.4, 6.4, 3.8), // the valley between the dunes
    oval(-25, -26, 5.4, 3), // the sand bank
  ],
  pools: [
    // The sea. Its shore is one long curve, with two bays and a point of sand between them.
    oval(0, -101, 118, 68),
    round(12, -32.5, 5.4),
    round(-15, -34.5, 4.6),
    round(37, -33, 7),
  ],
  narrowPools: [
    // What the tide leaves on the mud.
    round(29, -15.4, 2.6),
    round(32, -19, 2.4),
    round(20, -13, 1.9),
    round(18.6, -19.4, 2),
    round(28, -22.4, 1.9),
    // Two pools on the open sand.
    round(-16.6, -14, 1.9),
    round(10.5, -9, 1.7),
  ],
  brooks: [
    // The tide enters the mangrove through here.
    line(1.2, [
      [36, -31],
      [34, -25],
      [32, -19],
    ]),
    // And goes on between the roots, under the planks of the trail, to the last pool.
    line(0.9, [
      [32, -19],
      [28.8, -16],
      [24.5, -18.1],
      [18.6, -19.4],
    ]),
  ],
  fords: [
    // A bank of sand under the water, from one bay to the other.
    line(3.4, [
      [-20, -31],
      [-25, -36],
      [-21, -41],
      [-13, -39.6],
      [-10, -35],
    ]),
    line(2.4, [
      [-16.6, -14],
      [-16.4, -14],
    ]),
    line(2.4, [
      [10.5, -9],
      [10.7, -9],
    ]),
  ],
  dark: [MANGROVE],
  // The green that holds the sand, away from the sea.
  pale: [
    oval(14, 1.5, 7, 5.4),
    oval(-15, -4, 8, 5.4),
    oval(20, 21, 7, 4.6),
    oval(-12, 21, 9, 5.4),
    oval(40, -3, 7, 8),
    oval(12, 42, 26, 6),
    oval(-34, 34, 10, 8),
  ],
  gold: [oval(-36, -14, 9, 5)],
};
