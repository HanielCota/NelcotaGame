import { type Land, type ThingKind, thingsOf } from "@nelcota/game";
import { Group } from "three";

import { createThings, type ThingPart } from "../things/thing";
import { createDynamite, createGoldCart, createWantedPoster } from "./gang-things";
import { createGoldPile } from "./gold";
import { createMineMouth } from "./mine-mouth";
import { createRail } from "./rail";

const THINGS: readonly (readonly [ThingKind, () => ThingPart[]])[] = [
  ["mineMouth", createMineMouth],
  ["rail", createRail],
  ["goldCart", createGoldCart],
  ["dynamite", createDynamite],
  ["goldPile", createGoldPile],
  ["wantedPoster", createWantedPoster],
];

/** The mine of the Caju Dourado, and what his gang left in front of it. */
export function createMine(land: Land): Group {
  const mine = new Group();

  for (const [kind, create] of THINGS) {
    mine.add(createThings(create(), thingsOf(land, kind)));
  }

  return mine;
}
