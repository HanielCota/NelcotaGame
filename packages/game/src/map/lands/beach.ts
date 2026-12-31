import { pointAhead } from "../../geometry/shapes";
import { WALK_RADIUS } from "../places";
import { GROVE } from "./beach-ground";
import { frameOf, type Land, middleOfLand } from "./land";

const { at, round } = frameOf("beach");

const QUARTER = Math.PI / 2;

/** The palms around the floor of the last fight, with room to enter from the sides of the trails. */
const GROVE_PALMS = [2.35, 2.95, 3.55, 4.15, 4.75, 5.35, 5.95].map((heading, index) => ({
  ...pointAhead(GROVE, heading, 14.2 + (index % 2) * 0.8),
  turn: heading,
  scale: 0.95 + (index % 3) * 0.1,
}));

/** The coast where the fishermen live, under a high sun. */
export const BEACH: Land = {
  name: "beach",
  middle: middleOfLand("beach"),
  walkRadius: WALK_RADIUS,
  home: round(34, 15, 12.5),
  arena: GROVE,
  altar: { x: GROVE.x, z: GROVE.z },
  places: {
    ranch: at(33.6, 15.6), // the village
    crossroads: at(-0.6, 9.4), // the coconut stand
    bandstand: at(-6, 33), // the dunes
    lagoon: at(-8, -26), // the pier
    marsh: at(25.6, -9.4), // the mangrove
    quarry: at(-24.4, -25.6), // the sand bank
    stoneCircle: at(-35.4, 5.6), // the grove
  },
  orchard: [
    at(41.4, 22.6, { turn: 0.4, scale: 0.98 }), // it belongs to the village
    at(17, 6.6, { turn: 2.3, scale: 1 }),
    at(7.4, 17.8, { turn: 4.1, scale: 1.02 }),
    at(-7, 15.4, { turn: 5.2, scale: 1 }),
    at(-14, 1.6, { turn: 1.1, scale: 0.96 }),
    at(5.4, -4, { turn: 3.3, scale: 1 }),
    at(-9.6, -9, { turn: 0.9, scale: 1.04 }),
    at(10, -17.6, { turn: 2.8, scale: 0.96 }),
    at(33.4, -5.4, { turn: 5.9, scale: 1 }),
    at(16.6, -7.4, { turn: 4.6, scale: 0.98 }),
    at(-23, 13.4, { turn: 1.7, scale: 0.98 }),
    at(12, 35.6, { turn: 3.9, scale: 1.02 }),
    at(-13.6, 27, { turn: 0.2, scale: 1 }),
    at(24.8, 26, { turn: 5.5, scale: 0.96 }),
  ],
  landmarks: {
    house: { room: 5.4, places: [at(30, 5.8, { turn: 0.12 }), at(42, 8.4, { turn: -0.5 })] },
    campfire: { room: 1.2, places: [at(37.6, 16.6)] },
    stall: { room: 2.3, places: [at(0.4, 3.6, { turn: 0.1 })] },
    canoe: {
      room: 1.8,
      places: [
        at(-1.4, -28.4, { turn: 0.5 }),
        at(2.2, -29, { turn: 0.8 }),
        at(-19.4, -20.4, { turn: -0.9 }),
        at(20.6, -25.6, { turn: 1.9 }),
      ],
    },
    bench: { room: 1, places: [at(4.6, 9.6, { turn: -0.8 }), at(32, 20.4, { turn: 2.8 })] },
    lantern: {
      room: 0.6,
      places: [
        at(28, 19.4, { turn: QUARTER }),
        at(14.6, 16.4, { turn: QUARTER }),
        at(-6.4, -6.9, { turn: -QUARTER }),
        at(-11, -20.4, { turn: QUARTER }),
        at(-16, 11.8, { turn: QUARTER }),
        at(30.2, -4.6, { turn: -QUARTER }),
        at(2.6, 24.4, { turn: QUARTER }),
      ],
    },
    basket: {
      room: 0.7,
      places: [
        at(5.6, 4.6, { turn: 0.4 }),
        at(-5.4, 4, { turn: 2, scale: 0.9 }),
        at(44, 14.4, { turn: 1 }),
        at(-13.6, -27.8, { turn: 2.6 }),
      ],
    },
    signpost: { room: 0.7, places: [at(-4.2, 12.2, { turn: -0.1, scale: 1.2 })] },
    stump: { room: 1.2, places: [at(-22, -9.6, { turn: 1 }), at(38.6, -12, { turn: 3 })] },
    log: { room: 1.6, places: [at(19.6, -16.2, { y: -0.3, turn: 1.2, scale: 0.7 })] },
    rocks: {
      room: 1.2,
      places: [
        at(-30.4, -29, { turn: 0.4, scale: 1.4 }),
        at(-33.4, -26.4, { turn: 2.2, scale: 1.1 }),
        at(-28.4, -32.6, { turn: 4, scale: 1.2 }),
        at(6.6, -28.8, { turn: 1.2, scale: 0.9 }),
        at(28.6, -28.6, { turn: 3, scale: 1.3 }),
        at(-4.4, -40, { turn: 5, scale: 1.4 }),
        at(-25.4, 37.4, { turn: 1, scale: 1.1 }),
      ],
    },
  },
  things: {
    palm: [
      ...GROVE_PALMS,
      at(6.8, 5.4, { turn: 0.4, scale: 1.05 }),
      at(-6.6, 4.2, { turn: 2.2, scale: 0.95 }),
      at(20.8, 16.4, { turn: 4, scale: 1 }),
      at(40.6, 2, { turn: 1, scale: 1.1 }),
      at(-13.4, -18.4, { turn: 3, scale: 1 }),
      at(9.6, -26, { turn: 5.4, scale: 1.08 }),
      at(-1.6, -17.8, { turn: 0.9, scale: 0.92 }),
      at(18, 36.4, { turn: 2.6, scale: 1.02 }),
      at(-1.6, 38.6, { turn: 1.7, scale: 1 }),
      at(-35.2, -10.6, { turn: 1.4, scale: 1.45 }), // the tallest, where the king waits
    ],
    parasol: [
      at(-14, -28, { turn: 0.3 }),
      at(6.4, -20, { turn: 1.7 }),
      at(-22.4, -21, { turn: 2.6, scale: 0.95 }),
      at(12.6, -26, { turn: 4 }),
    ],
    raft: [at(-2.6, -36.4, { y: -0.16, turn: 0.7 }), at(17.4, -33.6, { y: -0.16, turn: -0.4 })],
  },
  fences: [],
  decks: [
    { from: at(-8, -28.8), to: at(-8, -43.6), halfWidth: 1.5, height: 0.3 },
    { from: at(21.6, -15.4), to: at(27.4, -20.8), halfWidth: 1, height: 0.12 },
  ],
  dummies: [
    { kind: "straw", ...at(39.6, 19.8) },
    { kind: "straw", ...at(36.6, 21.6) },
    { kind: "striker", ...at(42, 16.6) },
  ],
  bossSpots: {
    queenNut: at(17.4, 30.4),
    crabCashew: at(3, -22.8),
    mudCashew: at(30.4, -18.4),
    goldCashew: at(-23.6, 28.6),
    coconutKing: at(-36, -1.6),
  },
  boundTrees: {
    queenNut: at(16.4, 22.8),
    crabCashew: at(3.9, -15.7),
    mudCashew: at(30.4, -25.4),
    goldCashew: at(-25.6, 21.2),
  },
  /** Among the leaves of the tallest palm, behind the grove. */
  lastPerch: { ...at(-35.2, -10.6), height: 7.6 },
};
