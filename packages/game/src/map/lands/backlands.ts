import { pointAhead } from "../../geometry/shapes";
import { WALK_RADIUS } from "../places";
import { FIRE_YARD, ROCK_FIELD } from "./backlands-ground";
import { frameOf, type Land, middleOfLand } from "./land";

const { at, round } = frameOf("backlands");

const QUARTER = Math.PI / 2;

/** The wall behind the rocks, from the west to the north. Every other one shows another side. */
const WALL = [3.9, 3.62, 3.34, 3.06, 2.78, 2.5].map((heading, index) => ({
  ...pointAhead(ROCK_FIELD, heading, 12.8),
  turn: heading + Math.PI + (index % 2) * QUARTER,
  scale: 0.74 + (index % 3) * 0.08,
}));

/** Old stones around the fire, with room to enter from the west, the south and the east. */
const FIRE_STONES = [0.55, 1.05, 2.1, 2.6, 3.7, 4.2, 5.25, 5.75].map((heading, index) => ({
  ...pointAhead(FIRE_YARD, heading, 13.6),
  turn: heading + Math.PI,
  scale: 0.9 + (index % 3) * 0.14,
}));

/** The dry lands of the north-east, on the night when the ground catches fire. */
export const BACKLANDS: Land = {
  name: "backlands",
  middle: middleOfLand("backlands"),
  walkRadius: WALK_RADIUS,
  home: round(-31, 27.6, 12.5),
  arena: FIRE_YARD,
  altar: { x: FIRE_YARD.x, z: FIRE_YARD.z },
  places: {
    ranch: at(-30, 27.4), // the village
    crossroads: at(-0.6, 8), // the cross
    bandstand: at(-0.8, -9.4), // the cactuses
    lagoon: at(16.6, 23.4), // the pond
    marsh: at(35.6, 3.6), // the ashes
    quarry: at(-30.6, -16.6), // the rocks
    stoneCircle: at(27.6, -21.4), // the fire yard
  },
  orchard: [
    at(-34.8, 35, { turn: 0.4, scale: 0.98 }), // it belongs to the village
    at(-15, 24.4, { turn: 2.3, scale: 1 }),
    at(-3.4, 19.6, { turn: 4.1, scale: 0.96 }),
    at(8.4, 21.4, { turn: 5.2, scale: 1 }),
    at(-18, 6.4, { turn: 1.1, scale: 1.02 }),
    at(-30, 7.6, { turn: 3.3, scale: 1 }),
    at(-31, -4.4, { turn: 0.9, scale: 0.94 }),
    at(-12.4, -14, { turn: 2.8, scale: 1 }),
    at(9.6, -14.4, { turn: 5.9, scale: 0.98 }),
    at(8.4, 2.8, { turn: 4.6, scale: 0.94 }),
    at(22.6, 4.4, { turn: 1.7, scale: 1.02 }),
    at(27.4, -4, { turn: 3.9, scale: 1 }),
    at(-9.4, -34.6, { turn: 0.2, scale: 0.96 }),
    at(1.4, 41.4, { turn: 5.5, scale: 1 }),
  ],
  landmarks: {
    house: { room: 5.4, places: [at(-38.4, 21.4, { turn: 0.5 }), at(-27.4, 19.4, { turn: -0.2 })] },
    campfire: { room: 1.2, places: [at(-33.4, 29.4)] },
    stall: { room: 2.3, places: [at(-23.6, 28.6, { turn: -0.5 })] },
    cart: { room: 1.7, places: [at(-26.8, 35, { turn: 2.1 }), at(-12, 9.4, { turn: 0.7 })] },
    bench: { room: 1, places: [at(-36.6, 31.6, { turn: 2.2 }), at(4.4, 8.4, { turn: -1 })] },
    lantern: {
      room: 0.6,
      places: [
        at(-21.6, 25.6, { turn: QUARTER }),
        at(-12.6, 18.6, { turn: QUARTER }),
        at(-7.6, 9.2, { turn: QUARTER }),
        at(13.6, -4.8, { turn: -QUARTER }),
        at(-36.4, 7, { turn: QUARTER }),
        at(10.4, 28, { turn: QUARTER }),
        at(33.4, 11.8, { turn: -QUARTER }),
      ],
    },
    basket: { room: 0.7, places: [at(-21, 30.8), at(-30.4, 21.2, { turn: 2, scale: 0.9 })] },
    signpost: { room: 0.7, places: [at(-7.4, 5, { turn: -0.1, scale: 1.2 })] },
    stump: {
      room: 1.2,
      places: [
        at(4, 14.8, { turn: 1 }),
        at(-23.6, -1, { turn: 3 }),
        at(30.2, 7.8, { turn: 4.4, scale: 1.05 }),
        at(-5.6, -11, { turn: 0.4 }),
      ],
    },
    log: { room: 1.6, places: [at(12.7, 18.4, { turn: 0.9, scale: 0.7 })] },
    ledge: { room: 2.9, places: WALL },
    menhir: { room: 0.9, places: FIRE_STONES.filter((_, index) => index % 2 === 0) },
    menhirBroken: { room: 1.1, places: FIRE_STONES.filter((_, index) => index % 2 === 1) },
    rocks: {
      room: 1.2,
      places: [
        at(-20.6, -30, { turn: 0.4, scale: 1.4 }),
        at(-33.2, -11.8, { turn: 2.2, scale: 1.1 }),
        at(-18.8, -16.8, { turn: 4, scale: 1 }),
        at(-3.4, -5.6, { turn: 1.2, scale: 1.2 }),
        at(19.4, 12.8, { turn: 3, scale: 1 }),
        at(41.8, -1.4, { turn: 5, scale: 1.3 }),
        at(35, 21, { turn: 0.7, scale: 1.2 }),
      ],
    },
  },
  things: {
    cactus: [
      at(6.4, -20, { turn: 0.4, scale: 1.1 }),
      at(-5.6, -19, { turn: 2.2, scale: 1 }),
      at(5.8, -10.6, { turn: 1, scale: 0.9 }),
      at(-4.6, -13.4, { turn: 4, scale: 1.15 }),
      at(-14, 0.8, { turn: 3, scale: 0.95 }),
      at(12.4, 5.6, { turn: 5.4, scale: 1.05 }),
      at(-22, 13.4, { turn: 0.9, scale: 1 }),
      at(-34.6, 12, { turn: 2.6, scale: 1.1 }),
      at(15.6, -20.6, { turn: 1.7, scale: 1 }),
    ],
    dryTree: [
      at(-10, 28.6, { turn: 0.4, scale: 1.05 }),
      at(3.6, -34.4, { turn: 2.2, scale: 1 }),
      at(21, -6, { turn: 4, scale: 0.95 }),
      at(-24.6, 38.4, { turn: 1, scale: 1.1 }),
      at(43, 9.4, { turn: 3, scale: 1 }),
    ],
    emberRock: [
      at(42.2, 6.4, { turn: 0.4 }),
      at(32.4, -1.4, { turn: 2.2, scale: 0.8 }),
      at(39.6, -29.8, { turn: 4, scale: 1.1 }),
      at(16.4, -29.4, { turn: 1, scale: 0.9 }),
      at(28, -39.6, { turn: 0, scale: 3 }), // the great one, where the serpent sleeps
    ],
  },
  fences: [
    [at(-19, 27.4), at(-18.4, 31), at(-20.4, 33.6)],
    [at(-43.4, 26), at(-44, 30), at(-42.4, 34), at(-37.6, 37.8), at(-31, 39.4), at(-26, 38.8)],
  ],
  decks: [{ from: at(17.6, 22.6), to: at(24.4, 22.6), halfWidth: 1.2, height: 0.26 }],
  dummies: [
    { kind: "straw", ...at(-36.8, 26) },
    { kind: "straw", ...at(-39.4, 28) },
    { kind: "striker", ...at(-40.4, 31.6) },
  ],
  bossSpots: {
    queenNut: at(9.4, 31.4),
    cactusCashew: at(0.6, -19.4),
    goldCashew: at(37.6, -7),
    stoneCashew: at(-29, -26),
    fireSerpent: at(28, -28),
  },
  boundTrees: {
    queenNut: at(3.9, 30.3),
    cactusCashew: at(0.6, -23.5),
    goldCashew: at(41.5, -13.7),
    stoneCashew: at(-35.6, -26.9),
  },
  lastPerch: { ...at(28, -35.4), height: 5.2 },
};
