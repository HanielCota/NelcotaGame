import { frameOf, type Land, middleOfLand } from "../land";
import { HEART_RADIUS, ROOTED_METERS } from "./heart-ground";

const { at, round } = frameOf("heart");

/** The altar with the five holes, in the middle of the floor. */
const HOLES = at(0, 0);

/** Beside the fire, at the edge that is the farthest from him. */
const FIRESIDE = at(0, 10.8);

/** Behind the edge, where only his arms leave the wall. */
const ROOTED = at(0, -ROOTED_METERS);

/**
 * Inside the oldest cashew tree of all: only a round floor and the roots around it. There is no
 * village, no trail and nobody else, so every place is one of these three.
 */
export const HEART: Land = {
  name: "heart",
  middle: middleOfLand("heart"),
  walkRadius: HEART_RADIUS,
  home: null,
  arena: round(0, 0, HEART_RADIUS),
  altar: FIRESIDE,
  places: {
    ranch: FIRESIDE,
    crossroads: HOLES,
    bandstand: HOLES,
    lagoon: HOLES,
    marsh: HOLES,
    quarry: HOLES,
    stoneCircle: HOLES,
  },
  boundTrees: {},
  orchard: [],
  landmarks: { campfire: { room: 1.2, places: [at(4.4, 11.4)] } },
  things: {},
  fences: [],
  decks: [],
  dummies: [],
  bossSpots: { cajuBravo: ROOTED },
  lastPerch: { ...ROOTED, height: 0 },
};
