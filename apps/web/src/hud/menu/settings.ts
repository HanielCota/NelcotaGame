/** How much the graphics card has to draw, from the least to the most. */
export const QUALITIES = ["light", "medium", "high"] as const;

export type Quality = (typeof QUALITIES)[number];

/** What the person chose for this device. */
export interface Settings {
  /** The camera trembles with a heavy blow. */
  readonly hasShake: boolean;
  /** Numbers jump out of who was hit. */
  readonly hasNumbers: boolean;
  readonly quality: Quality;
}

export const DEFAULT_SETTINGS: Settings = { hasShake: true, hasNumbers: true, quality: "high" };

export const STORAGE_KEY = "nelcota-settings";

/** Far more than the settings need, so nothing strange is even read. */
const MOST_CHARACTERS = 500;

function readField(kept: object, name: keyof Settings): unknown {
  return Object.getOwnPropertyDescriptor(kept, name)?.value;
}

function readSwitch(
  kept: object,
  name: "hasShake" | "hasNumbers",
  { [name]: usual }: Settings,
): boolean {
  const choice = readField(kept, name);

  return typeof choice === "boolean" ? choice : usual;
}

/** Undefined when there is no such quality. */
export function readQuality(chosen: unknown): Quality | undefined {
  return QUALITIES.find((quality) => quality === chosen);
}

/** Anybody can change what the browser keeps, so each choice is checked on its own. */
export function readSettings(text: string | null, usual: Settings): Settings {
  if (text === null || text.length > MOST_CHARACTERS) {
    return usual;
  }

  try {
    const kept: unknown = JSON.parse(text);

    if (typeof kept !== "object" || kept === null) {
      return usual;
    }

    return {
      hasShake: readSwitch(kept, "hasShake", usual),
      hasNumbers: readSwitch(kept, "hasNumbers", usual),
      quality: readQuality(readField(kept, "quality")) ?? usual.quality,
    };
  } catch (error) {
    console.warn("The saved settings could not be read.", error);

    return usual;
  }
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
