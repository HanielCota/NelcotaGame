import { Howler } from "howler";

import { createEffectPlayer, type EffectPlace } from "./effect-player";
import { createLoopPlayer } from "./loop-player";
import {
  AMBIENCE_FILES,
  type AmbienceName,
  type EffectName,
  MUSIC_FILES,
  type MusicName,
} from "./sound-files";
import { createSoundLoader } from "./sound-loader";

const MUSIC_FADE_MS = 1600;
const AMBIENCE_FADE_MS = 3000;

/** Behind a window the music goes on, but lower. */
const QUIET_SHARE = 0.4;
const QUIET_MS = 150;
const VOLUME_MS = 20;

/** Any of these is what the browser waits for before it lets a page make noise. */
const WAKING_EVENTS = ["pointerdown", "pointerup", "keydown"] as const;

/** In percent. Zero is silence. */
export interface Volumes {
  readonly musicVolume: number;
  /** Of everything that is not music. */
  readonly soundVolume: number;
}

export interface Mixer {
  playEffect: (name: EffectName, place: EffectPlace) => void;
  playMusic: (name: MusicName | null) => void;
  playAmbience: (name: AmbienceName | null) => void;
  /** Brings a music before its time, so it starts without a wait. */
  prepareMusic: (name: MusicName) => void;
  /** May be told on every picture. */
  setVolumes: (volumes: Volumes) => void;
  setQuiet: (isQuiet: boolean) => void;
}

/** The ear needs much more power to notice twice the volume. */
function gainOf(volume: number): number {
  return (volume / 100) ** 2;
}

/** Follows the browser: silent until the player touches the page, and while the page is hidden. */
function keepAwake(context: AudioContext): void {
  function warn(error: unknown): void {
    console.warn("The browser did not change the sound", error);
  }

  function wake(): void {
    if (context.state !== "running" && !document.hidden) {
      context.resume().catch(warn);
    }
  }

  for (const name of WAKING_EVENTS) {
    window.addEventListener(name, wake, { capture: true, passive: true });
  }

  document.addEventListener("visibilitychange", () => {
    if (document.hidden) {
      // The tab may already be visible again when suspension finishes.
      context.suspend().then(wake).catch(warn);

      return;
    }

    wake();
  });
}

export function createMixer(volumes: Volumes): Mixer {
  if (typeof AudioContext === "undefined") {
    throw new Error("Web Audio is unavailable.");
  }

  // Activation and tab visibility belong to the game. Let Howler create its context only now.
  Howler.autoUnlock = false;
  Howler.autoSuspend = false;
  Howler.volume(1);

  const context = Howler.ctx;
  const limiter = new DynamicsCompressorNode(context, { threshold: -9, ratio: 12, attack: 0.002 });

  Howler.masterGain.disconnect();
  Howler.masterGain.connect(limiter).connect(context.destination);
  keepAwake(context);

  const load = createSoundLoader();
  const music = createLoopPlayer(load, MUSIC_FADE_MS, gainOf(volumes.musicVolume));
  const ambience = createLoopPlayer(load, AMBIENCE_FADE_MS, gainOf(volumes.soundVolume));
  const effects = createEffectPlayer(load, gainOf(volumes.soundVolume));
  let last = volumes;
  let quiet = false;

  function setVolumes(next: Volumes): void {
    if (next.musicVolume !== last.musicVolume) {
      music.setGain(gainOf(next.musicVolume) * (quiet ? QUIET_SHARE : 1), VOLUME_MS);
    }

    if (next.soundVolume !== last.soundVolume) {
      const gain = gainOf(next.soundVolume);

      effects.setGain(gain);
      ambience.setGain(gain, VOLUME_MS);
    }

    last = next;
  }

  function setQuiet(isQuiet: boolean): void {
    if (isQuiet !== quiet) {
      quiet = isQuiet;
      music.setGain(gainOf(last.musicVolume) * (quiet ? QUIET_SHARE : 1), QUIET_MS);
    }
  }

  return {
    playEffect: effects.play,
    playMusic: (name) => music.select(name === null ? null : MUSIC_FILES[name]),
    playAmbience: (name) => ambience.select(name === null ? null : AMBIENCE_FILES[name]),
    prepareMusic(name) {
      load(MUSIC_FILES[name]).catch((error: unknown) =>
        console.warn("The next music is missing", error),
      );
    },
    setVolumes,
    setQuiet,
  };
}
