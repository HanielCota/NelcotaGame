import { type BoundTree, type Finale, FINALE_STAGES, type Rite } from "@nelcota/game";
import * as v from "valibot";

import { steps } from "../values";
import { bossKind } from "./events";

export const finale: v.GenericSchema<unknown, Finale> = v.strictObject({
  stage: v.picklist(FINALE_STAGES),
  steps,
});

export const boundTree: v.GenericSchema<unknown, BoundTree> = v.strictObject({
  boss: bossKind,
  bark: steps,
});

export const rite: v.GenericSchema<unknown, Rite> = v.strictObject({
  share: v.pipe(v.number(), v.minValue(0), v.maxValue(1)),
  wakingSteps: v.nullable(steps),
});
