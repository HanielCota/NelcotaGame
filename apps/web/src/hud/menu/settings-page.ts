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

/** Shows what was chosen before, and tells each new choice at once. */
export function connectSettings(first: Settings, onChange: (settings: Settings) => void): void {
  let settings = first;

  function choose(chosen: Partial<Settings>): void {
    settings = { ...settings, ...chosen };
    onChange(settings);
  }

  for (const name of ["hasShake", "hasNumbers", "hasBigCursor"] as const) {
    const choice = findInput(SWITCHES[name]);

    choice.checked = settings[name];
    choice.addEventListener("change", () => {
      choose({ [name]: choice.checked });
    });
  }

  for (const quality of QUALITIES) {
    const choice = findInput(QUALITY_CHOICES[quality]);

    choice.checked = settings.quality === quality;
    // Only the one that was just chosen speaks.
    choice.addEventListener("change", () => {
      choose({ quality });
    });
  }

  connectFullscreen();
}
