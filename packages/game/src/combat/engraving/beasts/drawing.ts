import { type GroundPoint, metersBetween } from "../../../geometry/shapes";
import { stepsIn } from "../../../time";
import { type Foe, gapTo } from "../../foe";

/** What a beast of paper leaves on the ground when it is over. */
export const DRAWING = {
  lastsFor: 8,
  /** The most that one engraver has at once. Another one erases the oldest. */
  most: 3,
  /** Who walks this close to its middle steps on it. */
  stepReach: 1.3,
  /** From here to the skin of who the beast would attack. With nobody there it goes on waiting. */
  sight: 8,
  /** On the page of the peacock it stays, and rests for this long before it rises again. */
  restSeconds: 1.2,
  /** Of the damage that the beast did the first time. */
  damageShare: 0.5,
} as const;

/** The beasts that leave a drawing. */
export const DRAWN_BEASTS = ["jaguar", "ox"] as const;

export type DrawnBeast = (typeof DRAWN_BEASTS)[number];

export interface Drawing extends GroundPoint {
  readonly id: string;
  /** Who engraved it. Any friend may step on it. */
  readonly owner: string;
  readonly beast: DrawnBeast;
  readonly heading: number;
  readonly steps: number;
}

/** What only the match has to know about it. */
export interface WaitingDrawing extends Drawing {
  /** Somebody is on it since before it was ready. Only who arrives makes it rise. */
  readonly isTrodden: boolean;
  readonly restSteps: number;
}

/** The one of this engraver, together with what was already on the ground. */
export function addDrawing(
  drawings: readonly WaitingDrawing[],
  drawing: Drawing,
): readonly WaitingDrawing[] {
  const own = drawings.filter(({ owner }) => owner === drawing.owner);
  const erased = new Set(own.slice(0, Math.max(own.length + 1 - DRAWING.most, 0)));

  return [
    ...drawings.filter((one) => !erased.has(one)),
    // Who made it is still over it.
    { ...drawing, isTrodden: true, restSteps: 0 },
  ];
}

/** One step older, or null when the wind erased it. A page keeps it as it is. */
function age(drawing: WaitingDrawing, isKept: boolean): WaitingDrawing | null {
  const steps = drawing.steps + (isKept ? 0 : 1);

  return steps >= stepsIn(DRAWING.lastsFor)
    ? null
    : { ...drawing, steps, restSteps: Math.max(drawing.restSteps - 1, 0) };
}

/** Who a beast that rises from this place attacks: the closest one. */
export function findQuarry(place: GroundPoint, foes: readonly Foe[]): Foe | undefined {
  return foes
    .filter((foe) => gapTo(place, foe) <= DRAWING.sight)
    .toSorted((one, other) => gapTo(place, one) - gapTo(place, other))[0];
}

interface Around {
  readonly people: readonly GroundPoint[];
  readonly foes: readonly Foe[];
  /** If the page of the peacock keeps what is drawn on it. */
  readonly isKept: boolean;
}

export interface DrawingStep {
  /** Null when it is over. */
  readonly drawing: WaitingDrawing | null;
  /** Who the beast attacks when it rises in this step, or null. */
  readonly quarry: Foe | null;
}

/** One step of a drawing, which rises when somebody walks into it and there is who to attack. */
export function stepDrawing(before: WaitingDrawing, { people, foes, isKept }: Around): DrawingStep {
  const drawing = age(before, isKept);

  if (drawing === null) {
    return { drawing, quarry: null };
  }

  const isOn = people.some((person) => metersBetween(person, drawing) <= DRAWING.stepReach);

  if (!isOn) {
    return { drawing: { ...drawing, isTrodden: false }, quarry: null };
  }

  const quarry = drawing.isTrodden || drawing.restSteps > 0 ? undefined : findQuarry(drawing, foes);

  if (quarry === undefined) {
    return { drawing, quarry: null };
  }

  const kept = { ...drawing, isTrodden: true, restSteps: stepsIn(DRAWING.restSeconds) };

  return { drawing: isKept ? kept : null, quarry };
}
