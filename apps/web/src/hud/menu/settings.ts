/** How much the graphics card has to draw, from the least to the most. */
export const QUALITIES = ["light", "medium", "high"] as const;

export type Quality = (typeof QUALITIES)[number];

/** The most pictures in a second. Zero is as many as the screen shows. */
export const FRAME_LIMITS = [0, 60, 30] as const;

export type FrameLimit = (typeof FRAME_LIMITS)[number];

/** How the person likes the game. */
export interface Settings {
  /** The camera trembles with a heavy blow. */
  readonly hasShake: boolean;
  /** Numbers jump out of who was hit. */
  readonly hasNumbers: boolean;
  /** The cursor of the mouse is easier to find. */
  readonly hasBigCursor: boolean;
  readonly hasFps: boolean;
  readonly hasPing: boolean;
  /** How big what is over the match is, in percent. */
  readonly hudSize: number;
  readonly quality: Quality;
  /** The lights and marks of the blows of the friends. */
  readonly hasTeamEffects: boolean;
  readonly hasShadows: boolean;
  /** Grass, flowers, leaves and butterflies, which nobody can touch. */
  readonly hasDecoration: boolean;
  /** How many of its pixels the scene draws, in percent of each side. */
  readonly sharpness: number;
  readonly frameLimit: FrameLimit;
  /** In percent. Zero is silence. */
  readonly musicVolume: number;
  /** Of everything that is not music, in percent. */
  readonly soundVolume: number;
}

/** Null for each setting that the person never chose. */
export type ChosenSettings = { readonly [Name in keyof Settings]: Settings[Name] | null };

export const DEFAULT_SETTINGS: Settings = {
  hasShake: true,
  hasNumbers: true,
  hasBigCursor: false,
  hasFps: false,
  hasPing: false,
  hudSize: 100,
  quality: "high",
  hasTeamEffects: true,
  hasShadows: true,
  hasDecoration: true,
  sharpness: 100,
  frameLimit: 0,
  musicVolume: 60,
  soundVolume: 80,
};

/** What comes with a quality, until the person chooses something else. */
export function hasShadowsIn(quality: Quality): boolean {
  return quality !== "light";
}

type PictureSettings = Pick<
  Settings,
  "quality" | "hasTeamEffects" | "hasShadows" | "hasDecoration" | "sharpness" | "frameLimit"
>;

function completePicture(chosen: ChosenSettings): PictureSettings {
  const quality = chosen.quality ?? DEFAULT_SETTINGS.quality;

  return {
    quality,
    hasTeamEffects: chosen.hasTeamEffects ?? DEFAULT_SETTINGS.hasTeamEffects,
    hasShadows: chosen.hasShadows ?? hasShadowsIn(quality),
    hasDecoration: chosen.hasDecoration ?? DEFAULT_SETTINGS.hasDecoration,
    sharpness: chosen.sharpness ?? DEFAULT_SETTINGS.sharpness,
    frameLimit: chosen.frameLimit ?? DEFAULT_SETTINGS.frameLimit,
  };
}

/** The usual settings, where nothing was chosen. Who asks the system for less movement starts without the shaking. */
export function completeSettings(chosen: ChosenSettings, wantsLessMovement: boolean): Settings {
  return {
    ...completePicture(chosen),
    hasShake: chosen.hasShake ?? !wantsLessMovement,
    hasNumbers: chosen.hasNumbers ?? DEFAULT_SETTINGS.hasNumbers,
    hasBigCursor: chosen.hasBigCursor ?? DEFAULT_SETTINGS.hasBigCursor,
    hasFps: chosen.hasFps ?? DEFAULT_SETTINGS.hasFps,
    hasPing: chosen.hasPing ?? DEFAULT_SETTINGS.hasPing,
    hudSize: chosen.hudSize ?? DEFAULT_SETTINGS.hudSize,
    musicVolume: chosen.musicVolume ?? DEFAULT_SETTINGS.musicVolume,
    soundVolume: chosen.soundVolume ?? DEFAULT_SETTINGS.soundVolume,
  };
}
