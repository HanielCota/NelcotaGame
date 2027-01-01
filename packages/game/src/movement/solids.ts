import { clamp } from "../geometry/blend";
import { type GroundPoint, lengthOf, metersBetween, type Placement } from "../geometry/shapes";
import type { LandmarkKind } from "../map/landmarks";
import { type Land, THING_KINDS, type ThingKind } from "../map/lands/land";
import { LANDS, metersFromMiddle } from "../map/lands/lands";
import { thingsOf } from "../map/lands/wild";
import { WALK_RADIUS } from "../map/places";
import { BURITIS, PINK_IPES, YELLOW_IPES } from "../map/plants";
import { WILD_TREES } from "../map/wild-trees";
import { seenFrom } from "./floor";

/** A box with round corners, seen from above. With no sides, it is a disc. */
interface Footprint extends GroundPoint {
  halfX: number;
  halfZ: number;
  round: number;
}

interface Solid {
  /** An arrow flies over it. */
  isLow: boolean;
  place: Placement;
  footprint: Footprint;
  /** A circle around all of it, on the map, to skip at once what is far. */
  around: GroundPoint & { radius: number };
}

function round(x: number, z: number, radius: number): Footprint {
  return { x, z, halfX: 0, halfZ: 0, round: radius };
}

function box(x: number, z: number, halfX: number, halfZ: number): Footprint {
  const corner = 0.15;

  return { x, z, halfX: halfX - corner, halfZ: halfZ - corner, round: corner };
}

/** What each thing blocks, measured in its model at the height of a body. */
const FOOTPRINTS: Record<LandmarkKind, Footprint[]> = {
  house: [box(0, -1.6, 4, 2.5), box(1, 1.9, 3, 1.2), box(0.6, 3.7, 1.5, 0.7)],
  bandstand: [round(0, 0, 3)],
  mill: [box(0.2, 0, 2.6, 2.6)],
  bridge: [box(0, 1.8, 3.4, 0.25), box(0, -1.8, 3.4, 0.25)],
  arch: [round(-2.2, 0, 0.95), round(2, 0.1, 0.95)],
  log: [box(0, 0, 1.2, 3.7)],
  menhir: [round(0, 0, 0.95)],
  menhirBroken: [round(0, 0, 0.95)],
  ledge: [box(0, 0, 2.3, 2.4)],
  blocks: [box(0, 0, 0.95, 0.95)],
  pickaxe: [],
  hoist: [round(0.1, 0.3, 1.1)],
  signpost: [round(-0.1, 0.1, 0.35)],
  campfire: [round(0, 0, 0.85)],
  stall: [box(0, 0, 1.65, 1.2)],
  cart: [box(0, 0, 1, 1.4)],
  canoe: [box(0, 0, 0.6, 1.7)],
  bench: [box(0, 0, 0.95, 0.5)],
  lantern: [round(0, -0.6, 0.25), round(0, 0.6, 0.25)],
  basket: [round(0, 0, 0.45)],
  stump: [round(0, 0, 0.9)],
  rocks: [round(0, 0, 0.9)],
};

const THING_FOOTPRINTS: Record<ThingKind, Footprint[]> = {
  palm: [round(0, 0, 0.32)],
  cactus: [round(0, 0, 0.42)],
  dryTree: [round(0, 0, 0.36)],
  parasol: [round(0, 0, 0.2)],
  raft: [box(0, 0, 0.9, 2.1)],
  emberRock: [round(0, 0, 0.95)],
  cutStone: [box(0, 0, 1.65, 1.1)],
  grassyStone: [box(0, 0, 1.65, 1.1)],
  quarryMouth: [box(0, 0, 4.1, 1.2)],
  ladder: [],
  mineCart: [box(0, 0, 0.75, 1.1)],
  mineMouth: [box(0, 0, 3.8, 1.4)],
  rail: [],
  goldCart: [box(0, 0, 0.75, 1.1)],
  dynamite: [box(0, 0, 0.6, 0.45)],
  goldPile: [round(0, 0, 0.75)],
  wantedPoster: [box(0, 0, 0.85, 0.15)],
};

/** What does not get to the height of an arrow. */
const LOW: ReadonlySet<LandmarkKind | ThingKind> = new Set([
  "parasol",
  "raft",
  "bridge",
  "campfire",
  "canoe",
  "bench",
  "basket",
  "stump",
  "rocks",
  "mineCart",
  "goldCart",
  "dynamite",
  "goldPile",
]);

const CASHEW_TRUNK = round(0.1, 0.2, 0.75);

/** Of the small one that a boss holds. While its bark stands, the rules stop a body farther out. */
const BOUND_TRUNK = round(0, 0, 0.5);

/** The other trees, which only grow in the meadow. */
const TRUNKS = [
  [[...YELLOW_IPES, ...PINK_IPES], round(0, 0, 0.45)],
  [BURITIS, round(0, 0, 0.4)],
  [WILD_TREES, round(0, 0, 0.36)],
] as const satisfies [Placement[], Footprint][];

/** The opposite of `seenFrom`, for a way and not for a place: from inside a thing to the map. */
function turnedOut({ x, z }: GroundPoint, turn: number): GroundPoint {
  return {
    x: x * Math.cos(turn) + z * Math.sin(turn),
    z: z * Math.cos(turn) - x * Math.sin(turn),
  };
}

function standSolid(place: Placement, footprint: Footprint, isLow = false): Solid {
  const { scale = 1, turn = 0 } = place;
  const aside = turnedOut(footprint, turn);

  return {
    isLow,
    place,
    footprint,
    around: {
      x: place.x + aside.x * scale,
      z: place.z + aside.z * scale,
      radius: (Math.hypot(footprint.halfX, footprint.halfZ) + footprint.round) * scale,
    },
  };
}

/** The rails between two posts of a fence. */
function railOf(start: GroundPoint, end: GroundPoint): Solid {
  const along = metersBetween(start, end);

  return standSolid(
    {
      x: (start.x + end.x) / 2,
      z: (start.z + end.z) / 2,
      turn: Math.atan2(end.x - start.x, end.z - start.z),
    },
    box(0, 0, 0.2, along / 2 + 0.15),
    true,
  );
}

function isLandmarkKind(kind: string): kind is LandmarkKind {
  return Object.hasOwn(FOOTPRINTS, kind);
}

function solidsOf(land: Land): Solid[] {
  return [
    ...Object.entries(land.landmarks).flatMap(([kind, { places }]) =>
      isLandmarkKind(kind)
        ? places.flatMap((place) =>
            FOOTPRINTS[kind].map((footprint) => standSolid(place, footprint, LOW.has(kind))),
          )
        : [],
    ),
    ...THING_KINDS.flatMap((kind) =>
      thingsOf(land, kind).flatMap((place) =>
        THING_FOOTPRINTS[kind].map((footprint) => standSolid(place, footprint, LOW.has(kind))),
      ),
    ),
    ...land.orchard.map((place) => standSolid(place, CASHEW_TRUNK)),
    ...Object.values(land.boundTrees).map((place) => standSolid(place, BOUND_TRUNK)),
    ...land.fences.flatMap((posts) =>
      posts.slice(1).map((end, index) => railOf(posts[index] ?? end, end)),
    ),
  ];
}

const SOLIDS: Solid[] = [
  ...Object.values(LANDS).flatMap(solidsOf),
  ...TRUNKS.flatMap(([places, footprint]) => places.map((place) => standSolid(place, footprint))),
].filter(({ place }) => metersFromMiddle(place) < WALK_RADIUS + 6);

const CELL_METERS = 5;
const MAX_BODY_RADIUS = 2;
const EMPTY: Solid[] = [];

function cell(meters: number): number {
  return Math.floor(meters / CELL_METERS);
}

/** The map never moves. Include each obstacle in every cell a body could touch it from. */
function indexSolids(): Map<number, Map<number, Solid[]>> {
  const columns = new Map<number, Map<number, Solid[]>>();

  for (const solid of SOLIDS) {
    const { x, z, radius } = solid.around;
    const reach = radius + MAX_BODY_RADIUS;

    for (let column = cell(x - reach); column <= cell(x + reach); column += 1) {
      const rows = columns.get(column) ?? new Map<number, Solid[]>();

      columns.set(column, rows);

      for (let row = cell(z - reach); row <= cell(z + reach); row += 1) {
        const group = rows.get(row) ?? [];

        group.push(solid);
        rows.set(row, group);
      }
    }
  }

  return columns;
}

const COLUMNS = indexSolids();

function nearby({ x, z }: GroundPoint, radius: number): Solid[] {
  if (radius > MAX_BODY_RADIUS) {
    return SOLIDS;
  }

  return COLUMNS.get(cell(x))?.get(cell(z)) ?? EMPTY;
}

/** The way out for a point inside a box: through the side that is nearer. */
function throughNearestSide(x: number, z: number, deep: GroundPoint): GroundPoint {
  if (deep.x < deep.z) {
    return { x: x < 0 ? -deep.x : deep.x, z: 0 };
  }

  return { x: 0, z: z < 0 ? -deep.z : deep.z };
}

/** Reject the remaining distant obstacles before turning into their local coordinates. */
function isFar({ around }: Solid, body: GroundPoint, bodyRadius: number): boolean {
  const awayX = body.x - around.x;
  const awayZ = body.z - around.z;
  const reach = around.radius + bodyRadius;

  return awayX * awayX + awayZ * awayZ >= reach * reach;
}

/** How far a body has to move to leave a solid thing, or null when they do not touch. */
function wayOut(solid: Solid, body: GroundPoint, bodyRadius: number): GroundPoint | null {
  if (isFar(solid, body, bodyRadius)) {
    return null;
  }

  const { place, footprint } = solid;
  const { scale = 1, turn = 0 } = place;
  const seen = seenFrom(place, body);
  const x = seen.x - footprint.x * scale;
  const z = seen.z - footprint.z * scale;
  const halfX = footprint.halfX * scale;
  const halfZ = footprint.halfZ * scale;
  const reach = footprint.round * scale + bodyRadius;
  const awayX = x - clamp(x, -halfX, halfX);
  const awayZ = z - clamp(z, -halfZ, halfZ);
  const away = lengthOf(awayX, awayZ);

  if (away >= reach) {
    return null;
  }

  const depth = reach - away;
  const out =
    away === 0
      ? throughNearestSide(x, z, {
          x: halfX + reach - Math.abs(x),
          z: halfZ + reach - Math.abs(z),
        })
      : { x: (awayX / away) * depth, z: (awayZ / away) * depth };

  return turnedOut(out, turn);
}

/** Moves a body out of what it touches. It slides along walls because only the depth is undone. */
export function pushOut(body: GroundPoint, bodyRadius: number): GroundPoint {
  let spot = body;
  let group = nearby(spot, bodyRadius);

  for (let index = 0; index < group.length; index += 1) {
    const solid = group[index];

    if (solid === undefined) {
      continue;
    }

    const out = wayOut(solid, spot, bodyRadius);

    if (out !== null) {
      spot = { x: spot.x + out.x, z: spot.z + out.z };

      // A push across a cell boundary must continue in the original order, even at a corner.
      if (group !== SOLIDS && nearby(spot, bodyRadius) !== group) {
        group = SOLIDS;
        index = group.indexOf(solid);
      }
    }
  }

  return spot;
}

const TOUCH_METERS = 0.001; // a body right beside a wall is not inside it

export function isInsideSolid(body: GroundPoint, bodyRadius: number): boolean {
  return nearby(body, bodyRadius).some(
    (solid) => wayOut(solid, body, bodyRadius - TOUCH_METERS) !== null,
  );
}

/** If something tall is where an arrow is. */
export function stopsArrow(place: GroundPoint): boolean {
  return nearby(place, 0).some((solid) => !solid.isLow && wayOut(solid, place, 0) !== null);
}
