import * as v from "valibot";

/** How much the graphics card has to draw, from the least to the most. */
export const QUALITIES = ["light", "medium", "high"] as const;

export type Quality = (typeof QUALITIES)[number];

/** What the person chose for this device. */
export interface Settings {
  /** The camera trembles with a heavy blow. */
  readonly hasShake: boolean;
  /** Numbers jump out of who was hit. */
  readonly hasNumbers: boolean;
  /** The cursor of the mouse is easier to find. */
  readonly hasBigCursor: boolean;
  readonly quality: Quality;
}

export const DEFAULT_SETTINGS: Settings = {
  hasShake: true,
  hasNumbers: true,
  hasBigCursor: false,
  quality: "high",
};

export const STORAGE_KEY = "nelcota-settings";

/** Far more than the settings need, so nothing strange is even read. */
const MOST_CHARACTERS = 500;

/** Anybody can change what the browser keeps, so each choice is checked on its own. */
export function readSettings(text: string | null, usual: Settings): Settings {
  if (text === null) {
    return usual;
  }

  const saved = v.pipe(
    v.string(),
    v.maxLength(MOST_CHARACTERS),
    v.parseJson(),
    v.object({
      hasShake: v.fallback(v.boolean(), usual.hasShake),
      hasNumbers: v.fallback(v.boolean(), usual.hasNumbers),
      hasBigCursor: v.fallback(v.boolean(), usual.hasBigCursor),
      quality: v.fallback(v.picklist(QUALITIES), usual.quality),
    }),
  );
  const result = v.safeParse(saved, text);

  if (!result.success) {
    console.warn("The saved settings could not be read.", v.summarize(result.issues));

    return usual;
  }

  return result.output;
}

/** Who asks the system for less movement starts without the shaking. */
export function loadSettings(): Settings {
  const wantsLessMovement = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const usual = { ...DEFAULT_SETTINGS, hasShake: !wantsLessMovement };

  try {
    return readSettings(localStorage.getItem(STORAGE_KEY), usual);
  } catch (error) {
    console.warn("The browser did not open the saved settings.", error);

    return usual;
  }
}

export function saveSettings(settings: Settings): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
  } catch (error) {
    console.warn("The settings last only until the page closes.", error);
  }
}
