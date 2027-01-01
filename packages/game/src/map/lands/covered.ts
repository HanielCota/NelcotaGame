import { disc, distanceToAreas, type GroundArea, type GroundPoint } from "../../geometry/shapes";
import { COVERED, type Landmark } from "../landmarks";
import { distanceToDeck } from "../terrain";
import { BACKLANDS } from "./backlands";
import { BEACH } from "./beach";
import { HEART } from "./heart/heart";
import type { Land, LandName, ThingKind } from "./land";
import { landAt } from "./lands";
import { MEADOW } from "./meadow";

const TREE_ROOM = 1.6;
const POST_ROOM = 0.9;
const BOUND_TREE_ROOM = 2;

/** Meters around each thing where nothing grows. */
const THING_ROOMS: Readonly<Record<ThingKind, number>> = {
  palm: 1,
  cactus: 1.1,
  dryTree: 1.2,
  parasol: 1.6,
  raft: 2,
  emberRock: 1.3,
  cutStone: 2,
  grassyStone: 2.2,
  quarryMouth: 4.4,
  ladder: 0.8,
  mineCart: 2.6,
  mineMouth: 4.2,
  rail: 1,
  goldCart: 1.5,
  dynamite: 0.9,
  goldPile: 1.1,
  wantedPoster: 1,
};

function isThingKind(kind: string): kind is ThingKind {
  return Object.hasOwn(THING_ROOMS, kind);
}

function roomsOf({ room, places }: Landmark): GroundArea[] {
  return places.map(({ x, z, scale = 1 }) => disc(x, z, room * scale));
}

function coverBoundTrees({ boundTrees }: Land): GroundArea[] {
  return roomsOf({ room: BOUND_TREE_ROOM, places: Object.values(boundTrees) });
}

function coverThings({ things }: Land): GroundArea[] {
  return Object.entries(things).flatMap(([kind, places]) =>
    isThingKind(kind) ? roomsOf({ room: THING_ROOMS[kind], places: [...places] }) : [],
  );
}

function coverLand(land: Land): GroundArea[] {
  const { landmarks, orchard, fences } = land;

  return [
    ...Object.values(landmarks).flatMap(roomsOf),
    ...coverThings(land),
    ...orchard.map(({ x, z }) => disc(x, z, TREE_ROOM)),
    ...fences.flat().map(({ x, z }) => disc(x, z, POST_ROOM)),
    ...coverBoundTrees(land),
  ];
}

const COVERED_IN: Readonly<Record<LandName, readonly GroundArea[]>> = {
  meadow: [...COVERED, ...coverThings(MEADOW), ...coverBoundTrees(MEADOW)],
  beach: coverLand(BEACH),
  backlands: coverLand(BACKLANDS),
  heart: coverLand(HEART),
};

/** Meters to the nearest thing that people built or planted. Negative under it. */
export function builtAt(point: GroundPoint): number {
  const { name, decks } = landAt(point);

  return decks.reduce(
    (nearest, deck) => Math.min(nearest, distanceToDeck(deck, point)),
    distanceToAreas(COVERED_IN[name], point.x, point.z),
  );
}
