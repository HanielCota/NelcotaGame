import type {
  Arrow,
  ArrowRain,
  BatFlock,
  Beast,
  Called,
  Drawing,
  FallingSword,
  Hearth,
  LavaMeteor,
  LeafSphere,
  LunarField,
  PeacockPage,
  ThrownAxe,
  UmbralRift,
  Whirlwind,
} from "@nelcota/game";
import { DRAWN_BEASTS } from "@nelcota/game";
import * as v from "valibot";

import { amount, id, listOf, place, point, steps } from "../values";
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

const drawnBeast = v.picklist(DRAWN_BEASTS);

const beast: v.GenericSchema<unknown, Beast> = v.strictObject({
  id,
  owner: id,
  beast: drawnBeast,
  ...place,
  heading: amount,
  steps,
  isRisen: v.boolean(),
  foe: v.nullable(id),
  target: point,
});

const drawing: v.GenericSchema<unknown, Drawing> = v.strictObject({
  id,
  owner: id,
  beast: drawnBeast,
  ...place,
  heading: amount,
  steps,
});

const peacockPage: v.GenericSchema<unknown, PeacockPage> = v.strictObject({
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
  beasts: listOf(beast, MAX_THINGS),
  drawings: listOf(drawing, MAX_THINGS),
  peacockPages: listOf(peacockPage, MAX_THINGS),
  leafSpheres: listOf(leafSphere, MAX_THINGS),
} satisfies Record<keyof Called, v.GenericSchema>;
