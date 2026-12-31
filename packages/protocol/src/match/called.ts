import type {
  Arrow,
  ArrowRain,
  BatFlock,
  Butterfly,
  Called,
  Cocoon,
  FallingSword,
  Hearth,
  LavaMeteor,
  LeafSphere,
  LunarField,
  PaperBomb,
  PaperClone,
  PaperOcean,
  ThrownAxe,
  UmbralRift,
  Whirlwind,
} from "@nelcota/game";
import * as v from "valibot";

import { amount, id, listOf, place, steps } from "../values";
import { arrowKind } from "./events";

/** More than this of anything never fits in what somebody sees. */
export const MAX_THINGS = 200;

const whirlwind: v.GenericSchema<unknown, Whirlwind> = v.strictObject({
  id,
  owner: id,
  ...place,
  heading: amount,
  steps,
});

const fallingSword: v.GenericSchema<unknown, FallingSword> = v.strictObject({
  id,
  owner: id,
  ...place,
  steps,
});

const arrowRain: v.GenericSchema<unknown, ArrowRain> = v.strictObject({
  id,
  owner: id,
  ...place,
  steps,
});

const arrow: v.GenericSchema<unknown, Arrow> = v.strictObject({
  id,
  owner: id,
  kind: arrowKind,
  ...place,
  heading: amount,
  steps,
  isSteady: v.boolean(),
});

const thrownAxe: v.GenericSchema<unknown, ThrownAxe> = v.strictObject({
  id,
  owner: id,
  ...place,
  heading: amount,
  steps,
});

const batFlock: v.GenericSchema<unknown, BatFlock> = v.strictObject({
  id,
  owner: id,
  ...place,
  steps,
});

const lunarField: v.GenericSchema<unknown, LunarField> = v.strictObject({
  id,
  owner: id,
  ...place,
  steps,
});

const umbralRift: v.GenericSchema<unknown, UmbralRift> = v.strictObject({
  id,
  owner: id,
  ...place,
  steps,
});

const hearth: v.GenericSchema<unknown, Hearth> = v.strictObject({
  id,
  owner: id,
  ...place,
  steps,
});

const lavaMeteor: v.GenericSchema<unknown, LavaMeteor> = v.strictObject({
  id,
  owner: id,
  ...place,
  steps,
});

const butterfly: v.GenericSchema<unknown, Butterfly> = v.strictObject({
  id,
  owner: id,
  ...place,
  heading: amount,
  steps,
  isOrigami: v.boolean(),
  foe: v.nullable(id),
  fuse: v.nullable(steps),
});

const cocoon: v.GenericSchema<unknown, Cocoon> = v.strictObject({
  id,
  owner: id,
  ...place,
  steps,
  foe: v.nullable(id),
});

const paperClone: v.GenericSchema<unknown, PaperClone> = v.strictObject({
  id,
  owner: id,
  ...place,
  heading: amount,
  steps,
  foe: v.nullable(id),
});

const paperBomb: v.GenericSchema<unknown, PaperBomb> = v.strictObject({
  id,
  owner: id,
  ...place,
  heading: amount,
  steps,
  foe: v.nullable(id),
  isOnWall: v.boolean(),
  fuse: v.nullable(steps),
});

const paperOcean: v.GenericSchema<unknown, PaperOcean> = v.strictObject({
  id,
  owner: id,
  ...place,
  steps,
});

const leafSphere: v.GenericSchema<unknown, LeafSphere> = v.strictObject({
  id,
  owner: id,
  ...place,
  steps,
});

/** Everything that the heroes called and that now goes on without them. */
export const called = {
  whirlwinds: listOf(whirlwind, MAX_THINGS),
  fallingSwords: listOf(fallingSword, MAX_THINGS),
  arrows: listOf(arrow, MAX_THINGS),
  arrowRains: listOf(arrowRain, MAX_THINGS),
  thrownAxes: listOf(thrownAxe, MAX_THINGS),
  batFlocks: listOf(batFlock, MAX_THINGS),
  lunarFields: listOf(lunarField, MAX_THINGS),
  umbralRifts: listOf(umbralRift, MAX_THINGS),
  hearths: listOf(hearth, MAX_THINGS),
  lavaMeteors: listOf(lavaMeteor, MAX_THINGS),
  butterflies: listOf(butterfly, MAX_THINGS),
  cocoons: listOf(cocoon, MAX_THINGS),
  paperClones: listOf(paperClone, MAX_THINGS),
  paperBombs: listOf(paperBomb, MAX_THINGS),
  paperOceans: listOf(paperOcean, MAX_THINGS),
  leafSpheres: listOf(leafSphere, MAX_THINGS),
} satisfies Record<keyof Called, v.GenericSchema>;
