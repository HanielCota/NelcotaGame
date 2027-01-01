import { FENCE_POSTS, LANDMARKS } from "../landmarks";
import { MINE_THINGS } from "../mine/mine";
import {
  KING_TREE,
  MARSH,
  MINE,
  PLACES,
  QUARRY,
  RANCH,
  STONE_CIRCLE,
  WALK_RADIUS,
} from "../places";
import { ORCHARD_TREES } from "../plants";
import { QUARRY_THINGS } from "../quarry/quarry";
import { CLEARINGS, TRAILS } from "../trails";
import { DUMMY_SPOTS } from "../training-yard";
import { BOARDWALKS, BROOK_POOLS, BROOKS, FORDS, LAGOON, PIER, PUDDLES } from "../waters";
import { type Land, type LandGround, middleOfLand } from "./land";

export const MEADOW_GROUND: LandGround = {
  trails: TRAILS,
  clearings: CLEARINGS,
  pools: LAGOON,
  narrowPools: [...PUDDLES, ...BROOK_POOLS],
  brooks: BROOKS,
  fords: FORDS,
  dark: [MARSH],
  pale: [QUARRY],
  /** Under the crown of the King Cashew Tree, the ground is gold. */
  gold: [{ ...KING_TREE, radiusX: 15, radiusZ: 11 }],
};

/** The farm of the first three phases, in the morning, at sunset and at night. */
export const MEADOW: Land = {
  name: "meadow",
  middle: middleOfLand("meadow"),
  walkRadius: WALK_RADIUS,
  home: RANCH,
  arena: STONE_CIRCLE,
  altar: { x: STONE_CIRCLE.x, z: STONE_CIRCLE.z },
  places: PLACES,
  orchard: ORCHARD_TREES,
  landmarks: LANDMARKS,
  things: { ...QUARRY_THINGS, ...MINE_THINGS },
  fences: FENCE_POSTS,
  decks: [PIER, ...BOARDWALKS],
  dummies: DUMMY_SPOTS,
  /**
   * Beside a side trail, and never where people arrive, so nobody starts this fight without choosing
   * it. No crown of a tree hides these places from the camera.
   */
  bossSpots: {
    /** On the shore of the lagoon, between the pier and the ranch. */
    queenNut: { x: -18.5, z: 19 },
    /** On the trail that goes from the marsh to the watermill. */
    mudCashew: { x: -41, z: -16 },
    /** In front of the mine, inside the curve of its rails. */
    goldCashew: { x: MINE.x, z: MINE.z },
    /** In the middle of the dust of the quarry, with room for all of its fight. */
    stoneCashew: { x: QUARRY.x, z: QUARRY.z },
    /** On the side of the circle that faces his tree, so who has just arrived has room to get ready. */
    kingCashew: { x: STONE_CIRCLE.x, z: STONE_CIRCLE.z - 5.5 },
  },
  boundTrees: {
    queenNut: { x: -21.7, z: 14.8 },
    mudCashew: { x: -45.9, z: -14 },
    goldCashew: { x: 38.9, z: -28.3 },
    stoneCashew: { x: 38.4, z: 14.8 },
  },
  /** The end of a branch of the ancient tree. */
  lastPerch: { x: 4, z: -55.7, height: 7.4 },
};
