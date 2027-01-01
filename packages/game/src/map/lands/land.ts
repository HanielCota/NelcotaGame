import type { BossKind } from "../../enemies/traits";
import {
  disc,
  type GroundArea,
  type GroundLine,
  type GroundPoint,
  type Placement,
  pointsOf,
} from "../../geometry/shapes";
import type { Landmark, LandmarkKind } from "../landmarks";
import type { PlaceName } from "../places";
import type { DummySpot } from "../training-yard";
import type { Deck } from "../waters";

/** Every terrain of the game. The first phases share the meadow, and each of the others has its own. */
export const LAND_NAMES = ["meadow", "beach", "backlands", "heart"] as const;

export type LandName = (typeof LAND_NAMES)[number];

/**
 * All the lands are in the same world, one beside the other, so a point is enough to know what is
 * there. Nobody walks or sees from one to the next.
 */
const METERS_APART = 300;

export function middleOfLand(name: LandName): GroundPoint {
  return { x: LAND_NAMES.indexOf(name) * METERS_APART, z: 0 };
}

export function landNameAt(x: number): LandName {
  return LAND_NAMES[Math.round(x / METERS_APART)] ?? "meadow";
}

/** What the ground of a land is made of. */
export interface LandGround {
  readonly trails: readonly GroundLine[];
  /** Round pieces of bare ground, joined to the trails. */
  readonly clearings: readonly GroundArea[];
  /** Wide water, with a rough shore. */
  readonly pools: readonly GroundArea[];
  /** Water too narrow for a shore as rough as that. */
  readonly narrowPools: readonly GroundArea[];
  readonly brooks: readonly GroundLine[];
  /** Where the water is shallow and everybody walks through it. */
  readonly fords: readonly GroundLine[];
  /** The dark ground of the land: the mud of a marsh, or the ashes of a fire. */
  readonly dark: readonly GroundArea[];
  /** The other ground of the land: the dust of a quarry, or the grass of a beach. */
  readonly pale: readonly GroundArea[];
  /** What the leaves of the last tree cover. */
  readonly gold: readonly GroundArea[];
}

/** What grows or lies on a land without a model of its own: the scene builds it from simple shapes. */
export const THING_KINDS = [
  "palm",
  "cactus",
  "dryTree",
  "parasol",
  "raft",
  "emberRock",
  "cutStone",
  "grassyStone",
  "quarryMouth",
  "ladder",
  "mineCart",
  "mineMouth",
  "rail",
  "goldCart",
  "dynamite",
  "goldPile",
  "wantedPoster",
] as const;

export type ThingKind = (typeof THING_KINDS)[number];

export interface Land {
  readonly name: LandName;
  readonly middle: GroundPoint;
  /** Nobody walks farther than this from the middle, a little before the plants close the land. */
  readonly walkRadius: number;
  /** Where everybody arrives and heals, and where no enemy lives. Null where there is no village. */
  readonly home: GroundArea | null;
  /** The floor of the last fight. */
  readonly arena: GroundArea;
  /** Where who fell is born again. */
  readonly altar: GroundPoint;
  /** Where people arrive. Each land has a place of its own under each of these names. */
  readonly places: Readonly<Record<PlaceName, GroundPoint>>;
  /** The cashew trees, where the enemies grow. */
  readonly orchard: readonly Placement[];
  readonly landmarks: Readonly<Partial<Record<LandmarkKind, Landmark>>>;
  readonly things: Readonly<Partial<Record<ThingKind, readonly Placement[]>>>;
  /** The posts of each fence, in the order in which the rails join them. */
  readonly fences: readonly (readonly GroundPoint[])[];
  /** Planks over the water. The first one is the pier, with posts and ropes. */
  readonly decks: readonly Deck[];
  readonly dummies: readonly DummySpot[];
  /** Where each boss of this land stands guard. */
  readonly bossSpots: Readonly<Partial<Record<BossKind, GroundPoint>>>;
  /** The small tree that each mini boss holds in a bark, beside where it stands guard. */
  readonly boundTrees: Readonly<Partial<Record<BossKind, Placement>>>;
  /** Where the last boss waits, before it falls on the arena. */
  readonly lastPerch: GroundPoint & { readonly height: number };
}

/** Writes the map of a land as if its middle were the middle of the world. */
export interface Frame {
  readonly at: (x: number, z: number, more?: Omit<Placement, "x" | "z">) => Placement;
  readonly round: (x: number, z: number, radius: number) => GroundArea;
  readonly oval: (x: number, z: number, radiusX: number, radiusZ: number) => GroundArea;
  readonly line: (halfWidth: number, points: [x: number, z: number][]) => GroundLine;
}

export function frameOf(name: LandName): Frame {
  const { x: middle } = middleOfLand(name);

  return {
    at: (x, z, more = {}) => ({ ...more, x: middle + x, z }),
    round: (x, z, radius) => disc(middle + x, z, radius),
    oval: (x, z, radiusX, radiusZ) => ({ x: middle + x, z, radiusX, radiusZ }),
    line: (halfWidth, points) => ({
      halfWidth,
      points: pointsOf(points).map(({ x, z }) => ({ x: middle + x, z })),
    }),
  };
}
