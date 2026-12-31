import { findInput, findPart, setText } from "../page";
import { FRAME_LIMITS, hasShadowsIn, QUALITIES, type Quality, type Settings } from "./settings";
import { connectSettingsTabs } from "./settings-tabs";

const SWITCHES = {
  hasShake: "setting-shake",
  hasNumbers: "setting-numbers",
  hasBigCursor: "setting-cursor",
  hasFps: "setting-fps",
  hasPing: "setting-ping",
  hasTeamEffects: "setting-team-effects",
  hasShadows: "setting-shadows",
  hasDecoration: "setting-decoration",
} as const;

const QUALITY_CHOICES: Readonly<Record<Quality, string>> = {
  light: "quality-light",
  medium: "quality-medium",
  high: "quality-high",
};

interface SettingsActions {
  /** The person is still dragging, so nothing is kept yet. */
  onTry: (choice: Partial<Settings>) => void;
  onChoose: (choice: Partial<Settings>) => void;
}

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

/** The styles of the page draw everything over the match in this size. */
function showHudSize(percent: number): void {
  document.documentElement.style.setProperty("--hud-size", String(percent / 100));
}

const SLIDERS = {
  hudSize: "setting-hud-size",
  musicVolume: "setting-music",
  soundVolume: "setting-sound",
  sharpness: "setting-sharpness",
} as const;

const SLIDER_NAMES = ["hudSize", "musicVolume", "soundVolume", "sharpness"] as const;

type SliderName = (typeof SLIDER_NAMES)[number];

/** What a slider changes is seen or heard while the person drags it, and is kept when they let go. */
function connectSlider(
  name: SliderName,
  { onTry, onChoose }: SettingsActions,
): (percent: number) => void {
  const slider = findInput(SLIDERS[name]);
  const value = findPart(`${SLIDERS[name]}-value`);

  function show(percent: number): void {
    setText(value, `${percent}%`);

    if (name === "hudSize") {
      showHudSize(percent);
    }
  }

  slider.addEventListener("input", () => {
    show(slider.valueAsNumber);
    onTry({ [name]: slider.valueAsNumber });
  });
  slider.addEventListener("change", () => {
    onChoose({ [name]: slider.valueAsNumber });
  });

  return (percent) => {
    slider.valueAsNumber = percent;
    show(percent);
  };
}

const SWITCH_NAMES = [
  "hasShake",
  "hasNumbers",
  "hasBigCursor",
  "hasFps",
  "hasPing",
  "hasTeamEffects",
  "hasShadows",
  "hasDecoration",
] as const;

/** Gives the way to show the limit that is chosen. */
function connectFrameLimit({ onChoose }: SettingsActions): (limit: Settings["frameLimit"]) => void {
  const choice = findPart("setting-frame-limit");

  if (!(choice instanceof HTMLSelectElement)) {
    throw new Error("The limit of pictures of the page is not a list.");
  }

  choice.addEventListener("change", () => {
    const frameLimit = FRAME_LIMITS.find((limit) => String(limit) === choice.value);

    if (frameLimit !== undefined) {
      onChoose({ frameLimit });
    }
  });

  return (limit) => {
    choice.value = String(limit);
  };
}

/** Tells each new choice at once. Gives the way to show what is chosen. */
export function connectSettings(actions: SettingsActions): (settings: Settings) => void {
  const { onChoose } = actions;

  for (const name of SWITCH_NAMES) {
    const choice = findInput(SWITCHES[name]);

    choice.addEventListener("change", () => {
      onChoose({ [name]: choice.checked });
    });
  }

  for (const quality of QUALITIES) {
    // Only the one that was just chosen speaks. The shadows are part of what it promises.
    findInput(QUALITY_CHOICES[quality]).addEventListener("change", () => {
      onChoose({ quality, hasShadows: hasShadowsIn(quality) });
    });
  }

  const sliders = SLIDER_NAMES.map((name) => ({ name, show: connectSlider(name, actions) }));

  const showFrameLimit = connectFrameLimit(actions);

  connectFullscreen();
  connectSettingsTabs();

  return (settings) => {
    for (const name of SWITCH_NAMES) {
      findInput(SWITCHES[name]).checked = settings[name];
    }

    for (const { name, show } of sliders) {
      show(settings[name]);
    }

    showFrameLimit(settings.frameLimit);
    findInput(QUALITY_CHOICES[settings.quality]).checked = true;
  };
}
