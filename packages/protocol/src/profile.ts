import * as v from "valibot";

import { hero } from "./page-messages";
import { createReader } from "./read-message";
import { coins } from "./values";

/** Where the server answers what it keeps about who is signed in. */
export const PROFILE_PATH = "/api/profile";

const MAX_CHANGE = 512;
const MAX_PROFILE = 2048;

const quality = v.picklist(["light", "medium", "high"]);

/** What somebody chooses, one thing at a time. */
const preferenceChange = v.strictObject({
  hero: v.exactOptional(hero),
  /** They finished or skipped the first steps. */
  hasLearnedSteps: v.exactOptional(v.boolean()),
  hasShake: v.exactOptional(v.boolean()),
  hasNumbers: v.exactOptional(v.boolean()),
  hasBigCursor: v.exactOptional(v.boolean()),
  quality: v.exactOptional(quality),
});

export type PreferenceChange = v.InferOutput<typeof preferenceChange>;

/** Null for what they never chose. A choice that left the game, such as an old hero, also becomes null. */
const preferences = v.object({
  hero: v.fallback(v.nullable(hero), null),
  hasLearnedSteps: v.fallback(v.nullable(v.boolean()), null),
  hasShake: v.fallback(v.nullable(v.boolean()), null),
  hasNumbers: v.fallback(v.nullable(v.boolean()), null),
  hasBigCursor: v.fallback(v.nullable(v.boolean()), null),
  quality: v.fallback(v.nullable(quality), null),
});

export type Preferences = v.InferOutput<typeof preferences>;

const profile = v.strictObject({ coins, preferences });

/** What stays with an account, wherever the person signs in. */
export type Profile = v.InferOutput<typeof profile>;

/** What was kept about somebody, which may be nothing yet. */
export function readPreferences(kept: object = {}): Preferences {
  return v.parse(preferences, kept);
}

/** Null when it is not a change of the preferences. */
export const readPreferenceChange = createReader(preferenceChange, MAX_CHANGE);

/** Null when it is not a profile. */
export const readProfile = createReader(profile, MAX_PROFILE);
