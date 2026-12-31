import { MARK, type StormForm } from "@nelcota/game";
import * as v from "valibot";

import { amount, id, listOf, place, point, steps } from "../values";

const mark = v.strictObject({
  id: steps,
  ...place,
  heading: amount,
  metersLeft: amount,
  foe: v.nullable(id),
  steps,
  isOfFan: v.boolean(),
  isFresh: v.boolean(),
});

/** What the runner of the storm has. Null for everybody else. */
export const storm: v.GenericSchema<unknown, StormForm | null> = v.nullable(
  v.strictObject({
    ascendedSteps: steps,
    cut: v.strictObject({ next: v.picklist([0, 1, 2, 3]), steps }),
    daggers: steps,
    daggerSteps: steps,
    marks: listOf(mark, MARK.mostAscended),
    nextMark: steps,
    speed: v.strictObject({ charges: steps, steps }),
    topSteps: v.nullable(steps),
    jumpedSteps: steps,
    back: v.nullable(v.strictObject({ ...place, steps })),
    backWait: steps,
    guardSteps: steps,
    guardWait: steps,
    burstWait: steps,
    missedBy: v.nullable(id),
    cage: v.nullable(v.strictObject({ corners: v.tuple([point, point, point]), steps })),
    cageWait: steps,
  }),
);
