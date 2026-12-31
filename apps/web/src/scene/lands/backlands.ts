import { disc, LANDS, MAP_RADIUS, type ThingKind, thingsOf } from "@nelcota/game";
import type { Group } from "three";
import { float } from "three/tsl";

import { asDecoration } from "../drawing/instances";
import { pause } from "../drawing/pause";
import { createEmbers } from "../effects/drifting";
import { createGrass, growsInTheDry } from "../plants/grass";
import { createPebbles, DRY_PEBBLES } from "../stones/pebbles";
import { paintBacklands } from "../terrain/backlands-color";
import { createLandBase } from "./land-base";
import { createCactus } from "./things/cactus";
import { createDryTree } from "./things/dry-tree";
import { createEmberRock } from "./things/ember-rock";
import { createThings, type ThingPart } from "./things/thing";

const THINGS: readonly (readonly [ThingKind, () => ThingPart[]])[] = [
  ["cactus", createCactus],
  ["dryTree", createDryTree],
  ["emberRock", createEmberRock],
];

/** Everything of the Sertão em Brasa that is there before the players arrive. */
export async function createBacklands(): Promise<Group> {
  const land = LANDS.backlands;
  const { arena, middle } = land;
  const { group, paint } = await createLandBase(land, paintBacklands);

  for (const [kind, create] of THINGS) {
    group.add(createThings(create(), thingsOf(land, kind)));
  }

  await pause();
  group.add(createPebbles(middle, DRY_PEBBLES));
  await pause();

  const decoration = [
    await createGrass(paint.meadow, { middle, grows: growsInTheDry }),
    createEmbers({ area: arena, count: 70, share: float(1) }),
    createEmbers({ area: disc(middle.x, middle.z, MAP_RADIUS), count: 260, share: float(1) }),
  ];

  group.add(...decoration.map(asDecoration));

  return group;
}
