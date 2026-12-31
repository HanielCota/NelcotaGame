import { createChance, lerp } from "@nelcota/game";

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
function loadEffects(load: SoundLoader): ReadonlyMap<EffectName, AudioBuffer> {
  const effects = new Map<EffectName, AudioBuffer>();

  async function loadEffect(name: EffectName): Promise<void> {
    const buffer = await load(EFFECT_FILES[name].url);

    if (buffer !== null) {
      effects.set(name, buffer);
    }
  }

  for (const name of Object.keys(EFFECT_FILES).filter(isEffectName)) {
    loadEffect(name).catch((error: unknown) => console.warn("A sound is missing", error));
  }

  return effects;
}

/** Plays short sounds, each of them from its own side and distance. */
export function createEffectPlayer(
  context: AudioContext,
  output: AudioNode,
  load: SoundLoader,
): (name: EffectName, place: EffectPlace) => void {
  const effects = loadEffects(load);
  const chance = createChance(Date.now());
  const lastPlayed = new Map<EffectName, number>();

  function isTooSoon(name: EffectName): boolean {
    const last = lastPlayed.get(name);

    return last !== undefined && context.currentTime - last < REPEAT_SECONDS;
  }

  return (name, { side, share, waitSeconds }) => {
    const buffer = effects.get(name);

    // While the browser holds the sound, everything would wait and explode together later.
    if (buffer === undefined || context.state !== "running" || isTooSoon(name)) {
      return;
    }

    const { volume, variation } = EFFECT_FILES[name];
    const source = new AudioBufferSourceNode(context, {
      buffer,
      playbackRate: lerp(1 - variation, 1 + variation, chance()),
    });
    const fader = new GainNode(context, { gain: volume * share });
    const panner = new StereoPannerNode(context, { pan: side });

    lastPlayed.set(name, context.currentTime);
    source.connect(fader).connect(panner).connect(output);
    source.addEventListener("ended", () => panner.disconnect(), { once: true });
    source.start(context.currentTime + waitSeconds);
  };
}
