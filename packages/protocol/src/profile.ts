import { CAJUINA, OUTFITS, TOP_LEVEL, UPGRADED_MOVES } from "@nelcota/game";
import * as v from "valibot";

import { hero } from "./page-messages";
import { createReader } from "./read-message";
import { coins, drinks, levels, listOf, outfit, outfitName } from "./values";

/** Where the server answers what it keeps about who is signed in. */
export const PROFILE_PATH = "/api/profile";

/** Where a page asks for a better move, and hears the whole profile after it. */
export const UPGRADES_PATH = "/api/profile/upgrades";

/** Where a page buys clothes and drinks, and says what each hero wears. It also hears the whole profile. */
export const SHOP_PATH = "/api/profile/shop";

const MAX_CHANGE = 512;
const MAX_PROFILE = 2048;

/** The size of what is drawn over the match, in percent. */
const HUD_SIZE = { least: 60, most: 100, step: 5 } as const;

const hudSize = v.pipe(
  v.number(),
  v.safeInteger(),
  v.minValue(HUD_SIZE.least),
  v.maxValue(HUD_SIZE.most),
  v.multipleOf(HUD_SIZE.step),
);

/** Of the music, or of everything else, in percent. */
const VOLUME = { least: 0, most: 100, step: 5 } as const;

const volume = v.pipe(
  v.number(),
  v.safeInteger(),
  v.minValue(VOLUME.least),
  v.maxValue(VOLUME.most),
  v.multipleOf(VOLUME.step),
);

const quality = v.picklist(["light", "medium", "high"]);

/** How many of its pixels the scene draws, in percent of each side. */
const SHARPNESS = { least: 50, most: 100, step: 10 } as const;

const sharpness = v.pipe(
  v.number(),
  v.safeInteger(),
  v.minValue(SHARPNESS.least),
  v.maxValue(SHARPNESS.most),
  v.multipleOf(SHARPNESS.step),
);

/** The most pictures in a second. Zero is as many as the screen shows. */
const frameLimit = v.picklist([0, 30, 60]);

/** What somebody chooses, one thing at a time. */
const preferenceChange = v.strictObject({
  hero: v.exactOptional(hero),
  /** They finished or skipped the first steps. */
  hasLearnedSteps: v.exactOptional(v.boolean()),
  hasShake: v.exactOptional(v.boolean()),
  hasNumbers: v.exactOptional(v.boolean()),
  hasBigCursor: v.exactOptional(v.boolean()),
  hasFps: v.exactOptional(v.boolean()),
  hasPing: v.exactOptional(v.boolean()),
  hudSize: v.exactOptional(hudSize),
  quality: v.exactOptional(quality),
  hasTeamEffects: v.exactOptional(v.boolean()),
  hasShadows: v.exactOptional(v.boolean()),
  hasDecoration: v.exactOptional(v.boolean()),
  sharpness: v.exactOptional(sharpness),
  frameLimit: v.exactOptional(frameLimit),
  musicVolume: v.exactOptional(volume),
  soundVolume: v.exactOptional(volume),
});

export type PreferenceChange = v.InferOutput<typeof preferenceChange>;

/** Null for what they never chose. A choice that left the game, such as an old hero, also becomes null. */
const preferences = v.object({
  hero: v.fallback(v.nullable(hero), null),
  hasLearnedSteps: v.fallback(v.nullable(v.boolean()), null),
  hasShake: v.fallback(v.nullable(v.boolean()), null),
  hasNumbers: v.fallback(v.nullable(v.boolean()), null),
  hasBigCursor: v.fallback(v.nullable(v.boolean()), null),
  hasFps: v.fallback(v.nullable(v.boolean()), null),
  hasPing: v.fallback(v.nullable(v.boolean()), null),
  hudSize: v.fallback(v.nullable(hudSize), null),
  quality: v.fallback(v.nullable(quality), null),
  hasTeamEffects: v.fallback(v.nullable(v.boolean()), null),
  hasShadows: v.fallback(v.nullable(v.boolean()), null),
  hasDecoration: v.fallback(v.nullable(v.boolean()), null),
  sharpness: v.fallback(v.nullable(sharpness), null),
  frameLimit: v.fallback(v.nullable(frameLimit), null),
  musicVolume: v.fallback(v.nullable(volume), null),
  soundVolume: v.fallback(v.nullable(volume), null),
});

export type Preferences = v.InferOutput<typeof preferences>;

/** The levels of each hero. */
const heroLevels = v.strictObject({
  swordswoman: levels,
  iceArcher: levels,
  vampireMaid: levels,
  eclipseMage: levels,
  bonfireMage: levels,
  gravityMage: levels,
  leafSwordsman: levels,
  stormRunner: levels,
});

export type HeroLevels = v.InferOutput<typeof heroLevels>;

/** It says which level it wants, so an order that arrives twice is the same one. */
const upgradeOrder = v.strictObject({
  hero,
  move: v.picklist(UPGRADED_MOVES),
  level: v.pipe(v.number(), v.safeInteger(), v.minValue(1), v.maxValue(TOP_LEVEL)),
});

export type UpgradeOrder = v.InferOutput<typeof upgradeOrder>;

/** What somebody bought in the shop, and still has. */
const goods = v.strictObject({
  drinks,
  purchases: v.pipe(v.number(), v.safeInteger(), v.minValue(0)),
  outfits: listOf(outfitName, OUTFITS.length),
  worn: v.strictObject({
    swordswoman: outfit,
    iceArcher: outfit,
    vampireMaid: outfit,
    eclipseMage: outfit,
    bonfireMage: outfit,
    gravityMage: outfit,
    leafSwordsman: outfit,
    stormRunner: outfit,
  }),
});

export type Goods = v.InferOutput<typeof goods>;

const shopOrder = v.variant("kind", [
  /** To have these clothes, already on the hero that they were made for. */
  v.strictObject({ kind: v.literal("outfit"), outfit: outfitName }),
  /** To put on clothes that they already have, or the ones of always. */
  v.strictObject({ kind: v.literal("wear"), hero, outfit }),
  /** To have this many in the bag, so an order that arrives twice is the same one. */
  v.strictObject({
    kind: v.literal("drinks"),
    purchase: v.pipe(v.number(), v.safeInteger(), v.minValue(1)),
    count: v.pipe(v.number(), v.safeInteger(), v.minValue(1), v.maxValue(CAJUINA.most)),
  }),
]);

export type ShopOrder = v.InferOutput<typeof shopOrder>;

const profile = v.strictObject({ coins, preferences, levels: heroLevels, goods });

/** What stays with an account, wherever the person signs in. */
export type Profile = v.InferOutput<typeof profile>;

/** What was kept about somebody, which may be nothing yet. */
export function readPreferences(kept: object = {}): Preferences {
  return v.parse(preferences, kept);
}

/** Null when it is not a change of the preferences. */
export const readPreferenceChange = createReader(preferenceChange, MAX_CHANGE);

/** Null when it is not an order of an upgrade. */
export const readUpgradeOrder = createReader(upgradeOrder, MAX_CHANGE);

/** Null when it is not an order of the shop. */
export const readShopOrder = createReader(shopOrder, MAX_CHANGE);

/** Null when it is not a profile. */
export const readProfile = createReader(profile, MAX_PROFILE);
