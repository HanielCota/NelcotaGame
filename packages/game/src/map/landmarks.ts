import {
  disc,
  type GroundArea,
  type GroundPoint,
  type Placement,
  pointAhead,
} from "../geometry/shapes";
import { KING_TREE, QUARRY } from "./places";
import { BURITIS, ORCHARD_TREES, PINK_IPES, SUNFLOWERS, YELLOW_IPES } from "./plants";
import { STANDING_STONES } from "./stone-circle";
import { TRAINING_YARD } from "./training-yard";

export const HOUSE = { x: -11.6, z: 30.2 } as const satisfies Placement;
export const BANDSTAND = { x: 20.5, z: 12.4 } as const satisfies Placement;
/** Straight to the camera, which never turns: any other turn looks like a crooked bridge. */
export const BRIDGE = {
  x: 1.7,
  z: -15.4,
  y: -0.6, // the first plank is one step above the shore
  turn: Math.PI / 2,
} as const satisfies Placement;
export const MILL = { x: -42.2, z: 3.4 } as const satisfies Placement;
export const CAMPFIRE = { x: 2.4, z: 38 } as const satisfies Placement;

const TO_THE_RIGHT = Math.PI / 2;
const TO_THE_LEFT = -Math.PI / 2;

/** The wall of the quarry, from the north to the east, higher where the cut went deeper. */
const WALL = [
  { heading: 3.12, scale: 0.6, side: 0 },
  { heading: 2.84, scale: 0.78, side: TO_THE_LEFT },
  { heading: 2.52, scale: 0.92, side: 0 },
  { heading: 2.19, scale: 0.84, side: TO_THE_RIGHT },
  { heading: 1.88, scale: 0.9, side: 0 },
  { heading: 1.6, scale: 0.64, side: TO_THE_LEFT },
].map(({ heading, scale, side }) => ({
  ...pointAhead(QUARRY, heading, 13),
  // Every other rock shows another side, so nobody notices that it is the same one.
  turn: heading + Math.PI + side,
  scale,
}));

export interface Landmark {
  /** Meters around each one where nothing grows. */
  room: number;
  places: Placement[];
}

/** What people built or left on the ground, and where. */
export const LANDMARKS = {
  house: { room: 5.4, places: [HOUSE] },
  bandstand: { room: 3.6, places: [BANDSTAND] },
  mill: { room: 3.8, places: [MILL] },
  bridge: { room: 2.6, places: [BRIDGE] },
  arch: { room: 2.8, places: [{ x: 0.25, z: -22.4 }] },
  log: { room: 1.6, places: [{ x: -7.4, y: -0.4, z: -17.2, turn: -0.35, scale: 0.85 }] },
  menhir: { room: 0.9, places: STANDING_STONES.filter((_, index) => index % 3 !== 1) },
  menhirBroken: { room: 1.1, places: STANDING_STONES.filter((_, index) => index % 3 === 1) },
  ledge: { room: 2.9, places: WALL },
  blocks: { room: 1.5, places: [{ x: 26.8, z: -18, turn: 0.3 }] },
  pickaxe: { room: 0.4, places: [{ x: 28.4, z: -17.2, turn: 0.9 }] },
  hoist: { room: 1.5, places: [{ x: 34.6, z: -14.6, turn: 0.5 }] },
  // Its arrows point to the right, so it stands where a trail goes there.
  signpost: { room: 0.7, places: [{ x: 1.6, z: -2.9, turn: -0.1, scale: 1.2 }] },
  campfire: { room: 1.2, places: [CAMPFIRE] },
  stall: { room: 2.3, places: [{ x: 8, z: 32.4, turn: -0.4 }] },
  cart: { room: 1.7, places: [{ x: 8.6, z: 36.8, turn: -0.7 }] },
  canoe: { room: 1.8, places: [{ x: -24.4, y: -0.2, z: 10.4, turn: 0.3 }] },
  bench: {
    room: 1,
    places: [
      { x: 15.2, z: 10, turn: 0.9 },
      { x: 24, z: 8.2, turn: -0.7 },
      { x: 15.4, z: 17, turn: 2.4 },
      { x: 4.6, z: 40.8, turn: -2.6 },
      { x: -14.2, z: 8.8, turn: TO_THE_LEFT },
    ],
  },
  lantern: {
    room: 0.6,
    places: [
      { x: -4.4, z: 33.6, turn: TO_THE_RIGHT },
      { x: 8.4, z: 24.4, turn: TO_THE_LEFT },
      { x: -5.8, z: 7.2, turn: TO_THE_RIGHT },
      { x: -17.2, z: 2.6, turn: TO_THE_LEFT },
      { x: 5.6, z: -11.4, turn: TO_THE_LEFT },
      { x: 4.2, z: -20.4, turn: TO_THE_LEFT },
      { x: 18.6, z: -1.8, turn: TO_THE_RIGHT },
      { x: 13.2, z: 19.7, turn: TO_THE_RIGHT },
      { x: -20.6, z: -10, turn: TO_THE_RIGHT },
      { x: -44.4, z: 9.8, turn: TO_THE_LEFT },
    ],
  },
  basket: {
    room: 0.7,
    places: [
      { x: 5.2, z: 31.6, scale: 0.9 },
      { x: -6.6, z: 34.8, turn: 1 },
      { x: 11.6, z: 41.4, turn: 2.6, scale: 0.8 },
      { x: 8, z: 4.6, turn: 0.4 },
      { x: -12, z: 21, turn: 2 },
    ],
  },
  stump: {
    room: 1.2,
    places: [
      { x: 9.8, z: 17.6, turn: 0.3 },
      { x: -5.4, z: 12.6, turn: 1.8, scale: 1.1 },
      { x: 10.4, z: -11.2, turn: 5.6, scale: 0.9 },
      { x: -31.4, z: -30.8, turn: 0.1 },
      { x: 23.4, z: 0.6, turn: 4.4, scale: 1.05 },
    ],
  },
  rocks: {
    room: 1.2,
    places: [
      { x: 15.8, z: -26.8, turn: 0.4, scale: 1.3 },
      { x: 13.2, z: -27.4, turn: 2.2, scale: 1 },
      { x: 16.6, z: -24, turn: 4, scale: 0.8 },
      { x: 23.6, z: -20.4, turn: 1, scale: 1.1 },
      { x: 39.8, z: -7, turn: 3, scale: 1.2 },
      { x: 38, z: -4.8, turn: 5, scale: 0.7 },
    ],
  },
} satisfies Record<string, Landmark>;

export type LandmarkKind = keyof typeof LANDMARKS;

const METERS_BETWEEN_POSTS = 1.9;

/** The corners of each fence of the ranch. */
const FENCES: GroundPoint[][] = [
  [
    { x: -19, z: 40.4 },
    { x: -10.4, z: 43 },
    { x: -2.4, z: 44 },
    { x: 2, z: 44.2 },
    { x: 11, z: 43.4 },
    { x: 17.6, z: 38.4 },
    { x: 18.2, z: 32 },
  ],
];

/** Each corner has one post, even when two sides of the fence meet there. */
function postsOf(corners: GroundPoint[]): GroundPoint[] {
  return corners.flatMap((end, index) => {
    const start = corners[index - 1];

    if (start === undefined) {
      return [end];
    }

    const length = Math.hypot(end.x - start.x, end.z - start.z);
    const count = Math.max(Math.round(length / METERS_BETWEEN_POSTS), 1);

    return Array.from({ length: count }, (_, post) => ({
      x: start.x + ((end.x - start.x) * (post + 1)) / count,
      z: start.z + ((end.z - start.z) * (post + 1)) / count,
    }));
  });
}

/** The posts of each fence, in the order in which the rails join them. */
export const FENCE_POSTS: GroundPoint[][] = FENCES.map(postsOf);

const PLANTED = [
  [ORCHARD_TREES, 1.6],
  [YELLOW_IPES, 1.6],
  [PINK_IPES, 1.6],
  [BURITIS, 0.8],
] as const satisfies [Placement[], number][];

function roomsOf({ room, places }: Landmark): GroundArea[] {
  return places.map(({ x, z, scale = 1 }) => disc(x, z, room * scale));
}

/** Where nothing else grows, because something stands there. */
export const COVERED: GroundArea[] = [
  ...Object.values(LANDMARKS).flatMap(roomsOf),
  ...PLANTED.flatMap(([places, room]) => roomsOf({ room, places })),
  ...SUNFLOWERS.map(({ x, z }) => disc(x, z, 0.7)),
  ...FENCE_POSTS.flat().map(({ x, z }) => disc(x, z, 0.9)),
  { ...KING_TREE, radiusX: 7.6, radiusZ: 6.6 },
  ...TRAINING_YARD,
];
