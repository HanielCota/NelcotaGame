import { findInput, findPart } from "../page";
import { QUALITIES, type Quality, type Settings } from "./settings";

const SWITCHES = {
  hasShake: "setting-shake",
  hasNumbers: "setting-numbers",
  hasBigCursor: "setting-cursor",
} as const;

const QUALITY_CHOICES: Readonly<Record<Quality, string>> = {
  light: "quality-light",
  medium: "quality-medium",
  high: "quality-high",
};

/** The switch follows the window, because Esc also leaves the full screen. */
function connectFullscreen(): void {
  const choice = findInput("setting-fullscreen");

  findPart("fullscreen-line").hidden = !document.fullscreenEnabled;

  function showState(): void {
    choice.checked = document.fullscreenElement !== null;
  }

  document.addEventListener("fullscreenchange", showState);
  choice.addEventListener("change", () => {
    const change = choice.checked
      ? document.documentElement.requestFullscreen()
      : document.exitFullscreen();

    change.catch((error: unknown) => {
      console.warn("The browser did not change the full screen.", error);
      showState();
    });
  });
}

const SWITCH_NAMES = ["hasShake", "hasNumbers", "hasBigCursor"] as const;

/** Tells each new choice at once. Gives the way to show what is chosen. */
export function connectSettings(
  onChoose: (choice: Partial<Settings>) => void,
): (settings: Settings) => void {
  for (const name of SWITCH_NAMES) {
    const choice = findInput(SWITCHES[name]);

    choice.addEventListener("change", () => {
      onChoose({ [name]: choice.checked });
    });
  }

  for (const quality of QUALITIES) {
    // Only the one that was just chosen speaks.
    findInput(QUALITY_CHOICES[quality]).addEventListener("change", () => {
      onChoose({ quality });
    });
  }

  connectFullscreen();

  return (settings) => {
    for (const name of SWITCH_NAMES) {
      findInput(SWITCHES[name]).checked = settings[name];
    }

    findInput(QUALITY_CHOICES[settings.quality]).checked = true;
  };
}
