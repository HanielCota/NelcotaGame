import type { Heart, Mine, Puddle, Rock } from "@nelcota/game";
import * as v from "valibot";

import { amount, id, place, steps } from "../values";

/* What lies on the ground of the match. */

export const heart: v.GenericSchema<unknown, Heart> = v.strictObject({ id, ...place, steps });

export const mine: v.GenericSchema<unknown, Mine> = v.strictObject({
  id,
  foe: id,
  ...place,
  steps,
  fuseSteps: v.nullable(steps),
});

export const puddle: v.GenericSchema<unknown, Puddle> = v.strictObject({
  id,
  foe: id,
  ...place,
  steps,
});

export const rock: v.GenericSchema<unknown, Rock> = v.strictObject({
  id,
  foe: id,
  ...place,
  radius: amount,
  steps,
});
