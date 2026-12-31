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

const MUSIC_FADE_SECONDS = 1.6;
const AMBIENCE_FADE_SECONDS = 3;

/** Behind a window the music goes on, but lower. */
const QUIET_SHARE = 0.4;
const QUIET_SECONDS = 0.15;
const VOLUME_SECONDS = 0.02;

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
  const context = new AudioContext();
  // Holds the loudest moments, when many things explode together.
  const limiter = new DynamicsCompressorNode(context, { threshold: -9, ratio: 12, attack: 0.002 });
  const musicBus = new GainNode(context);
  const quietBus = new GainNode(context);
  const effectBus = new GainNode(context);
  const load = createSoundLoader(context);
  let wasQuiet = false;
  let last = volumes;

  limiter.connect(context.destination);
  musicBus.connect(limiter);
  effectBus.connect(limiter);
  quietBus.connect(musicBus);

  const changeMusic = createLoopPlayer(context, quietBus, load, MUSIC_FADE_SECONDS);
  const changeAmbience = createLoopPlayer(context, effectBus, load, AMBIENCE_FADE_SECONDS);

  function setVolumes({ musicVolume, soundVolume }: Volumes): void {
    if (musicVolume === last.musicVolume && soundVolume === last.soundVolume) {
      return;
    }

    last = { musicVolume, soundVolume };
    musicBus.gain.setTargetAtTime(gainOf(musicVolume), context.currentTime, VOLUME_SECONDS);
    effectBus.gain.setTargetAtTime(gainOf(soundVolume), context.currentTime, VOLUME_SECONDS);
  }

  function setQuiet(isQuiet: boolean): void {
    if (isQuiet === wasQuiet) {
      return;
    }

    wasQuiet = isQuiet;
    quietBus.gain.setTargetAtTime(isQuiet ? QUIET_SHARE : 1, context.currentTime, QUIET_SECONDS);
  }

  musicBus.gain.value = gainOf(volumes.musicVolume);
  effectBus.gain.value = gainOf(volumes.soundVolume);
  keepAwake(context);

  return {
    playEffect: createEffectPlayer(context, effectBus, load),
    playMusic: (name) => changeMusic(name === null ? null : MUSIC_FILES[name]),
    playAmbience: (name) => changeAmbience(name === null ? null : AMBIENCE_FILES[name]),
    prepareMusic(name) {
      load(MUSIC_FILES[name].url).catch((error: unknown) =>
        console.warn("The next music is missing", error),
      );
    },
    setVolumes,
    setQuiet,
  };
}
