import { LANDS, type ThingKind, thingsOf } from "@nelcota/game";
import type { Group } from "three";

import { asDecoration } from "../drawing/instances";
import { pause } from "../drawing/pause";
import { createGrass, growsOnSand } from "../plants/grass";
import { createPebbles, SHELLS } from "../stones/pebbles";
import { paintBeach } from "../terrain/beach-color";
import { createLandBase } from "./land-base";
import { createPalm } from "./things/palm";
import { createParasol } from "./things/parasol";
import { createRaft } from "./things/raft";
import { createThings, type ThingPart } from "./things/thing";

const THINGS: readonly (readonly [ThingKind, () => ThingPart[]])[] = [
  ["palm", createPalm],
  ["parasol", createParasol],
  ["raft", createRaft],
];

/** Everything of the Praia do Cajueiro that is there before the players arrive. */
export async function createBeach(): Promise<Group> {
  const land = LANDS.beach;
  const { group, paint } = await createLandBase(land, paintBeach);

  for (const [kind, create] of THINGS) {
    group.add(createThings(create(), thingsOf(land, kind)));
  }

  await pause();
  group.add(createPebbles(land.middle, SHELLS));
  await pause();

  const grass = await createGrass(paint.meadow, { middle: land.middle, grows: growsOnSand });

  group.add(asDecoration(grass));

  return group;
}
