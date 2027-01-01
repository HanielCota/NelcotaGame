import {
  type Ailment,
  AILMENT_KINDS,
  BLESSING_PAIRS,
  BLESSINGS,
  CAJUINA,
  type Gifts,
  type GroundPoint,
  type Levels,
  OFFER_SIZE,
  OUTFITS,
  REBIRTH,
  SAP,
  TOP_BLESSING,
  TOP_LEVEL,
} from "@nelcota/game";
import * as v from "valibot";

/** Far beyond any place, turn or speed of the game. It only keeps absurd numbers out. */
const FARTHEST = 10_000;

const LONGEST_ID = 40;

export const amount = v.pipe(v.number(), v.finite(), v.minValue(-FARTHEST), v.maxValue(FARTHEST));

/** Of who is fought. Each person of the match gives more to the bosses, far beyond any place. */
export const foeHealth = v.pipe(v.number(), v.finite(), v.minValue(0), v.maxValue(1_000_000));

/** Steps since something started, or until it ends. */
export const steps = v.pipe(v.number(), v.safeInteger(), v.minValue(0));

/** The most that somebody keeps. It has room for years, and still fits on the screen. */
export const MAX_COINS = 999_999_999;

export const coins = v.pipe(v.number(), v.safeInteger(), v.minValue(0), v.maxValue(MAX_COINS));

/** How many times something happened, or how much of it there was, in a whole match. */
export const total = v.pipe(v.number(), v.safeInteger(), v.minValue(0), v.maxValue(999_999_999));

const level = v.pipe(v.number(), v.safeInteger(), v.minValue(0), v.maxValue(TOP_LEVEL));

export const levels: v.GenericSchema<unknown, Levels> = v.strictObject({
  swing: level,
  whirlwind: level,
  dash: level,
  parry: level,
  skySword: level,
});

export const ailmentKind = v.picklist(AILMENT_KINDS);

/** What a blow left on somebody, or null. */
export const ailment: v.GenericSchema<unknown, Ailment | null> = v.nullable(
  v.strictObject({ kind: ailmentKind, steps }),
);

export const outfitName = v.picklist(OUTFITS);

/** Null for the clothes that a hero always had. */
export const outfit = v.nullable(outfitName);

/** How many there are in a bag. */
export const drinks = v.pipe(v.number(), v.safeInteger(), v.minValue(0), v.maxValue(CAJUINA.most));

/** Of one person, or the ones that are left for everybody. */
export const rebirths = v.pipe(
  v.number(),
  v.safeInteger(),
  v.minValue(0),
  v.maxValue(REBIRTH.perPhase),
);

/** How many times the mud took some of the most health of somebody. */
export const sapped = v.pipe(v.number(), v.safeInteger(), v.minValue(0), v.maxValue(SAP.most));

export const id = v.pipe(v.string(), v.minLength(1), v.maxLength(LONGEST_ID));

/** For the objects that also are somewhere. */
export const place = { x: amount, z: amount };

export const point: v.GenericSchema<unknown, GroundPoint> = v.strictObject(place);

export function listOf<Output>(
  item: v.GenericSchema<unknown, Output>,
  most: number,
): v.GenericSchema<unknown, Output[]> {
  return v.pipe(v.array(item), v.maxLength(most));
}

export const blessing = v.picklist(BLESSINGS);

/** Far beyond the bosses of a match. */
const MAX_CHOICES = 1000;

/** What the bosses gave to somebody, and what they may choose now. */
export const gifts: v.GenericSchema<unknown, Gifts> = v.strictObject({
  taken: listOf(blessing, BLESSING_PAIRS.length * TOP_BLESSING),
  offer: listOf(blessing, OFFER_SIZE),
  owed: v.pipe(v.number(), v.safeInteger(), v.minValue(0), v.maxValue(MAX_CHOICES)),
});

/**
 * A schema that accepts everything of a type of the game, and nothing else. When the game gets a new
 * action or a new enemy, what is missing here becomes a type error instead of a refused message.
 */
export function exactly<Wanted>() {
  return <Schema extends v.GenericSchema<unknown, Wanted>>(
    schema: Schema & ([Wanted] extends [v.InferOutput<Schema>] ? unknown : never),
  ): v.GenericSchema<unknown, Wanted> => schema;
}
