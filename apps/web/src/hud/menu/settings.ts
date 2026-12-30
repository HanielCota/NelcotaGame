/** How much the graphics card has to draw, from the least to the most. */
export const QUALITIES = ["light", "medium", "high"] as const;

export type Quality = (typeof QUALITIES)[number];

/** How the person likes the game. */
export interface Settings {
  /** The camera trembles with a heavy blow. */
  readonly hasShake: boolean;
  /** Numbers jump out of who was hit. */
  readonly hasNumbers: boolean;
  /** The cursor of the mouse is easier to find. */
  readonly hasBigCursor: boolean;
  /** How big what is over the match is, in percent. */
  readonly hudSize: number;
  readonly quality: Quality;
}

/** Null for each setting that the person never chose. */
export type ChosenSettings = { readonly [Name in keyof Settings]: Settings[Name] | null };

export const DEFAULT_SETTINGS: Settings = {
  hasShake: true,
  hasNumbers: true,
  hasBigCursor: false,
  hudSize: 100,
  quality: "high",
};

/** The usual settings, where nothing was chosen. Who asks the system for less movement starts without the shaking. */
export function completeSettings(chosen: ChosenSettings, wantsLessMovement: boolean): Settings {
  return {
    hasShake: chosen.hasShake ?? !wantsLessMovement,
    hasNumbers: chosen.hasNumbers ?? DEFAULT_SETTINGS.hasNumbers,
    hasBigCursor: chosen.hasBigCursor ?? DEFAULT_SETTINGS.hasBigCursor,
    hudSize: chosen.hudSize ?? DEFAULT_SETTINGS.hudSize,
    quality: chosen.quality ?? DEFAULT_SETTINGS.quality,
  };
}
