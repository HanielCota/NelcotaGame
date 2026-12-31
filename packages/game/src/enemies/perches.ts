import { lerp, turnBetween } from "../geometry/blend";
import { createChance } from "../geometry/chance";
import {
  distanceToArea,
  FAR_METERS,
  type GroundPoint,
  headingTo,
  metersBetween,
  type Placement,
  pointAhead,
} from "../geometry/shapes";
import { landOf } from "../map/lands/lands";
import { waterAt } from "../map/terrain";
import { BODY_RADIUS } from "../movement/body";
import { hasFloor } from "../movement/floor";
import { isInsideSolid } from "../movement/solids";
import type { Phase } from "../phase";
import { type Enemy, hangEnemy, type Perch } from "./enemy";
import { ENEMIES, type EnemyKind } from "./traits";

type Groups = readonly (readonly EnemyKind[])[];

/**
 * Who grows together in one tree, in the order that they join it. The trees take these groups in
 * turns. Each phase brings somebody new, so a group always asks for something that the last phase
 * did not teach.
 */
const GROUPS: Readonly<Record<Phase, Groups>> = {
  1: [
    ["cashew", "greenNut", "bombCashew", "greenNut"],
    ["cashew", "cashew", "greenNut", "greenNut"],
    ["rollerCashew", "greenNut", "greenNut", "cashew"],
    ["greenNut", "bombCashew", "cashew", "greenNut"],
  ],
  2: [
    ["shieldCashew", "greenNut", "bombCashew", "greenNut", "cashew"],
    ["cashew", "thornNut", "cashew", "greenNut", "rollerCashew"],
    ["rollerCashew", "greenNut", "cashew", "thornNut", "greenNut"],
    ["greenNut", "bombCashew", "shieldCashew", "thornNut", "cashew"],
  ],
  3: [
    ["shieldCashew", "healerNut", "bombCashew", "greenNut", "cashew", "thornNut"],
    ["cashew", "thornNut", "rollerCashew", "greenNut", "bombCashew", "greenNut"],
    ["rollerCashew", "healerNut", "cashew", "shieldCashew", "greenNut", "cashew"],
    ["thornNut", "bombCashew", "shieldCashew", "greenNut", "rollerCashew", "greenNut"],
  ],
  4: [
    ["rollerCashew", "rollerCashew", "healerNut", "greenNut", "shieldCashew", "greenNut"],
    ["thornNut", "bombCashew", "shieldCashew", "thornNut", "cashew", "bombCashew"],
    ["shieldCashew", "healerNut", "greenNut", "rollerCashew", "thornNut", "cashew"],
    ["bombCashew", "greenNut", "cashew", "rollerCashew", "greenNut", "thornNut"],
  ],
  5: [
    ["shieldCashew", "healerNut", "thornNut", "rollerCashew", "bombCashew", "shieldCashew"],
    ["bombCashew", "thornNut", "rollerCashew", "greenNut", "healerNut", "rollerCashew"],
    ["shieldCashew", "thornNut", "bombCashew", "cashew", "thornNut", "greenNut"],
    ["rollerCashew", "bombCashew", "healerNut", "shieldCashew", "greenNut", "thornNut"],
  ],
  6: [], // nobody else gets into the heart of the tree
};

/** The branches of a cashew tree, measured in its model. The fruits hang below their ends. */
const BRANCHES = [
  { heading: 0.13, reach: 2.45, height: 1.95 },
  { heading: 1.35, reach: 1.75, height: 2.55 },
  { heading: -0.62, reach: 1.75, height: 2.6 },
  { heading: -2.9, reach: 2.45, height: 1.8 },
] as const;

/** The crown hides from the camera what falls to the north of it. */
const WIDEST_HEADING = 1.75;

/** To one side of the branch, in radians. At its very end hangs the fruit of the tree itself. */
const LEAST_ASIDE = 0.22;
const MOST_ASIDE = 0.42;

const ATTEMPTS = 80;
const NEAREST_LANDING = 0.7;
const FARTHEST_LANDING = 2.8;

/** Room between two bodies that land. */
const LANDING_GAP = 0.4;
const DRY_METERS = 0.3;

interface Landing {
  readonly home: GroundPoint;
  readonly perch: Perch;
}

function isFree(home: GroundPoint, radius: number, others: readonly Landing[]): boolean {
  return (
    waterAt(home.x, home.z) > DRY_METERS &&
    hasFloor(home) &&
    !isInsideSolid(home, Math.max(radius, BODY_RADIUS)) &&
    others.every((other) => metersBetween(home, other.home) > radius * 2 + LANDING_GAP)
  );
}

/** Picks a branch that the camera sees, and a free place on the ground a little farther out. */
function findLanding(
  { x, z, turn = 0, scale = 1 }: Placement,
  radius: number,
  others: readonly Landing[],
  chance: () => number,
): Landing | null {
  const branches = BRANCHES.map((branch) => ({
    ...branch,
    heading: turnBetween(0, branch.heading + turn),
  })).filter(({ heading }) => Math.abs(heading) <= WIDEST_HEADING);

  for (let attempt = 0; attempt < ATTEMPTS; attempt += 1) {
    const branch = branches[Math.floor(chance() * branches.length)];

    if (branch === undefined) {
      return null;
    }

    const side = chance() < 0.5 ? -1 : 1;
    const heading = branch.heading + side * lerp(LEAST_ASIDE, MOST_ASIDE, chance());
    const end = pointAhead({ x, z }, heading, branch.reach * scale);
    const home = pointAhead(end, heading, lerp(NEAREST_LANDING, FARTHEST_LANDING, chance()));

    if (isFree(home, radius, others)) {
      return { home, perch: { ...end, height: branch.height * scale } };
    }
  }

  return null;
}

/** The village picks its own fruits, so nobody attacks close to it. */
function wildOrchardOf(phase: Phase): Placement[] {
  const { orchard, home } = landOf(phase);

  return orchard.filter(({ x, z }) => home === null || distanceToArea(home, x, z) >= FAR_METERS);
}

/** Every fruit of the map that turns into an enemy, already grown on its branch. */
export function placeEnemies(phase: Phase): Enemy[] {
  return wildOrchardOf(phase).flatMap((tree, treeIndex) => {
    const chance = createChance(treeIndex * 101 + 7);
    const landings: Landing[] = [];
    const groups = GROUPS[phase];
    const kinds = groups[treeIndex % groups.length] ?? [];

    return kinds.flatMap((kind, index) => {
      const landing = findLanding(tree, ENEMIES[kind].radius, landings, chance);

      if (landing === null) {
        return [];
      }

      landings.push(landing);

      return [
        hangEnemy({
          id: `enemy-${treeIndex}-${index}`,
          kind,
          phase,
          ...landing,
          heading: headingTo(landing.home, tree), // its back to the camera, so the face is a surprise
        }),
      ];
    });
  });
}
