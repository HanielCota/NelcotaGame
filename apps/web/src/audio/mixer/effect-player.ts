import { createChance, lerp } from "@nelcota/game";
import { type Howl, Howler } from "howler";

import { EFFECT_FILES, type EffectName } from "./sound-files";
import type { SoundLoader } from "./sound-loader";

/** Many hits in the same instant sound like one, and together they would only be louder. */
const REPEAT_SECONDS = 0.045;

export interface EffectPlace {
  readonly side: number;
  readonly share: number;
  readonly waitSeconds: number;
}

function isEffectName(name: string): name is EffectName {
  return Object.hasOwn(EFFECT_FILES, name);
}

/** Brings every effect at once, because a strike cannot wait for its sound. */
function loadEffects(load: SoundLoader): ReadonlyMap<EffectName, Howl> {
  const effects = new Map<EffectName, Howl>();

  async function loadEffect(name: EffectName): Promise<void> {
    const sound = await load(EFFECT_FILES[name]);

    if (sound !== null) {
      effects.set(name, sound);
    }
  }

  for (const name of Object.keys(EFFECT_FILES).filter(isEffectName)) {
    loadEffect(name).catch((error: unknown) => console.warn("A sound is missing", error));
  }

  return effects;
}

/** Plays short sounds, each of them from its own side and distance. */
export function createEffectPlayer(load: SoundLoader, initial: number) {
  const effects = loadEffects(load);
  const chance = createChance(Date.now());
  const lastPlayed = new Map<EffectName, number>();
  const active = new Map<number, { sound: Howl; volume: number }>();
  let gain = initial;

  function play(name: EffectName, { side, share, waitSeconds }: EffectPlace): void {
    const sound = effects.get(name);
    const last = lastPlayed.get(name) ?? -Infinity;
    const { ctx } = Howler;

    if (sound === undefined || ctx.state !== "running" || ctx.currentTime - last < REPEAT_SECONDS) {
      return;
    }

    lastPlayed.set(name, ctx.currentTime);

    const { volume, variation } = EFFECT_FILES[name];

    function start(effect: Howl): void {
      if (ctx.state !== "running" || document.hidden) {
        return;
      }

      const id = effect.play();

      effect.volume(volume * share * gain, id);

      if (variation > 0) {
        effect.rate(lerp(1 - variation, 1 + variation, chance()), id);
      }

      // Adding a panner restarts a source in Howler. Centered hits need no panner.
      if (side !== 0) {
        effect.stereo(side, id);
      }

      active.set(id, { sound: effect, volume: volume * share });
      effect.once("end", () => active.delete(id), id);
    }

    if (waitSeconds > 0) {
      setTimeout(start, waitSeconds * 1000, sound);

      return;
    }

    start(sound);
  }

  return {
    play,
    setGain(next: number) {
      gain = next;

      for (const [id, { sound, volume }] of active) {
        sound.volume(volume * gain, id);
      }
    },
  };
}
