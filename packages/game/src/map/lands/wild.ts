import { lerp } from "../../geometry/blend";
import { disc, distanceToArea, type Placement } from "../../geometry/shapes";
import type { LandmarkKind } from "../landmarks";
import { MAP_RADIUS } from "../places";
import { scatter, type Spot } from "../scatter";
import { terrainAt, wavesAt } from "../terrain";
import { BACKLANDS } from "./backlands";
import { BEACH } from "./beach";
import type { Land, ThingKind } from "./land";

/** How thick the border of plants that closes a land is. */
const BORDER_METERS = 12;

/** A tall crown hides what is behind it, and the players need to see the trails and the fight. */
const CROWN_HIDES_METERS = 3.6;

/** The people of a village keep the land around it open. */
const HOME_METERS = 3;

const ARENA_METERS = 4;

interface Growth {
  readonly key: number;
  readonly squareMeters: number;
  readonly smallest: number;
  readonly biggest: number;
  /** How many of the places outside the land are taken, from 0 to 1. */
  readonly border: number;
  /** The same for the groves inside it, and for the open field. */
  readonly grove: number;
  readonly field: number;
  /** Meters that it keeps from everything else. */
  readonly room: number;
}

function hidesTheWay({ x, z }: Spot, { arena }: Land): boolean {
  return (
    terrainAt(x, z - CROWN_HIDES_METERS).path < 1.4 || distanceToArea(arena, x, z) < ARENA_METERS
  );
}

function grow(land: Land, growth: Growth): Placement[] {
  const { middle, home } = land;
  const { key, squareMeters, border, grove, field, room, smallest, biggest } = growth;

  function accept(spot: Spot): boolean {
    const { x, z, terrain, built, chance } = spot;

    if (Math.min(terrain.path, terrain.water, built) < room || hidesTheWay(spot, land)) {
      return false;
    }

    const outside = Math.hypot(x - middle.x, z - middle.z) - MAP_RADIUS;

    // The camera looks from the south, so tall plants there would hide the player.
    const edge = z - middle.z > Math.abs(x - middle.x) * 0.75 ? 2.5 : -1;

    if (outside > edge) {
      return outside < BORDER_METERS && chance < border;
    }

    if (home !== null && distanceToArea(home, x, z) < HOME_METERS) {
      return false;
    }

    return chance < (wavesAt(x * 0.3, z * 0.3, 6) > 0.12 ? grove : field);
  }

  return scatter({
    squareMeters,
    key,
    within: disc(middle.x, middle.z, MAP_RADIUS + BORDER_METERS),
    accept,
  }).map(({ x, z, turn, size }) => ({ x, z, turn, scale: lerp(smallest, biggest, size) }));
}

const PALMS: Growth = {
  key: 71,
  squareMeters: 3.4,
  smallest: 0.8,
  biggest: 1.25,
  border: 0.86,
  grove: 0.16,
  field: 0.05,
  room: 1.8,
};

const CACTUSES: Growth = {
  key: 72,
  squareMeters: 3.6,
  smallest: 0.75,
  biggest: 1.35,
  border: 0.4,
  grove: 0.16,
  field: 0.05,
  room: 1.6,
};

const DRY_TREES: Growth = {
  key: 73,
  squareMeters: 3.5,
  smallest: 0.85,
  biggest: 1.35,
  border: 0.7,
  grove: 0.13,
  field: 0.05,
  room: 2.2,
};

/** Two plants of different kinds never grow one inside the other. */
function apartFrom(plants: Placement[], others: readonly Placement[], meters: number): Placement[] {
  return plants.filter(({ x, z }) =>
    others.every((other) => Math.hypot(other.x - x, other.z - z) > meters),
  );
}

const dryTrees = grow(BACKLANDS, DRY_TREES);

const WILD: Readonly<Record<Land["name"], Partial<Record<ThingKind, Placement[]>>>> = {
  meadow: {},
  beach: { palm: grow(BEACH, PALMS) },
  backlands: { dryTree: dryTrees, cactus: apartFrom(grow(BACKLANDS, CACTUSES), dryTrees, 1.8) },
  heart: {},
};

/** All the things of one kind in a land: the ones that somebody placed, and the ones that grew alone. */
export function thingsOf({ name, things }: Land, kind: ThingKind): Placement[] {
  return [...(things[kind] ?? []), ...(WILD[name][kind] ?? [])];
}

/** The models of this kind that the land has. */
export function landmarksOf({ landmarks }: Land, kind: LandmarkKind): readonly Placement[] {
  return landmarks[kind]?.places ?? [];
}
