import { frameOf, type LandGround } from "./land";

const { round, oval, line } = frameOf("backlands");

const MAIN_HALF_WIDTH = 1.8;
const SIDE_HALF_WIDTH = 1.2;

/** The floor of the last fight, which never stopped burning. */
export const FIRE_YARD = round(28, -24, 13);

/** Bare rock, up to the wall behind it. */
export const ROCK_FIELD = round(-28, -23, 12);

/**
 * Dry land around the bed of a river that lost its water. Two ways go from the village to the fire
 * yard, one over the rocks and one along the last pond, and they meet at the old cross.
 */
export const BACKLANDS_GROUND: LandGround = {
  trails: [
    // From the village to the cross, and on to the fire yard.
    line(MAIN_HALF_WIDTH, [
      [-31, 28],
      [-21, 20],
      [-9, 14],
      [0, 6],
      [9, -3],
      [17, -12],
      [21, -18],
    ]),
    // The bed of the river: the widest way of all, from the rocks to the pond.
    line(3, [
      [-24, -14],
      [-14, -5],
      [-4, 1],
      [5, 9],
      [13, 14],
      [19, 17],
    ]),
    // From the village to the rocks.
    line(SIDE_HALF_WIDTH, [
      [-31, 28],
      [-38, 17],
      [-41, 4],
      [-38, -9],
      [-31, -17],
    ]),
    // From the rocks to the west side of the fire yard, through the cactuses.
    line(SIDE_HALF_WIDTH, [
      [-26, -24],
      [-15, -29],
      [-3, -26],
      [6, -30],
      [17, -26],
    ]),
    // From the cross to the cactuses.
    line(SIDE_HALF_WIDTH, [
      [0, 6],
      [-1, -4],
      [1, -15],
      [-3, -26],
    ]),
    // From the village to the pond.
    line(SIDE_HALF_WIDTH, [
      [-31, 28],
      [-20, 36],
      [-6, 37],
      [7, 33],
      [15, 26],
      [18, 18],
    ]),
    // From the pond to the ashes and the fire yard.
    line(SIDE_HALF_WIDTH, [
      [18, 18],
      [29, 11.5],
      [37, 5],
      [38, -5],
      [33, -13],
    ]),
  ],
  clearings: [
    oval(-31, 27.4, 8.4, 5.6), // the yard of the village
    oval(0, 6, 5.6, 4.4), // around the cross
    round(28, -24, 11.6),
    oval(-28, -21.4, 9.4, 7.4),
    oval(36, 3.4, 6, 5),
    oval(0.4, -17, 5, 4.4),
  ],
  // What is left of the pond.
  pools: [round(26, 22, 6), round(31.5, 26, 5), round(23, 29, 4.2)],
  narrowPools: [round(-9, -2.2, 1.7), round(9.4, 11.4, 1.6)],
  brooks: [],
  fords: [
    line(2.2, [
      [-9.2, -2.2],
      [-8.8, -2.2],
    ]),
    line(2.2, [
      [9.2, 11.4],
      [9.6, 11.4],
    ]),
  ],
  // What burned, and still glows between the cracks.
  dark: [round(28, -24, 14.4), oval(37, 2.4, 8.6, 7.6)],
  pale: [ROCK_FIELD, oval(-9, -2, 7, 5), oval(11, 12.6, 7.4, 4.6)],
  gold: [],
};
