import { type Land, type ThingKind, thingsOf } from "@nelcota/game";
import { Group } from "three";

import { createCutStone, createGrassyStone } from "./things/cut-stone";
import { createLadder } from "./things/ladder";
import { createMineCart } from "./things/mine-cart";
import { createQuarryMouth } from "./things/quarry-mouth";
import { createThings, type ThingPart } from "./things/thing";

const THINGS: readonly (readonly [ThingKind, () => ThingPart[]])[] = [
  ["cutStone", createCutStone],
  ["grassyStone", createGrassyStone],
  ["quarryMouth", createQuarryMouth],
  ["ladder", createLadder],
  ["mineCart", createMineCart],
];

/** The steps that people cut around the floor of the quarry, and what they left on them. */
export function createQuarry(land: Land): Group {
  const quarry = new Group();

  for (const [kind, create] of THINGS) {
    quarry.add(createThings(create(), thingsOf(land, kind)));
  }

  return quarry;
}
