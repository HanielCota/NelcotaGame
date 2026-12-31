import type { SoundLoader } from "./sound-loader";

export interface Loop {
  readonly url: string;
  readonly volume: number;
  readonly loopSeconds: number;
}

/** Where the loop begins inside the file, away from the silence that an MP3 may have at its edges. */
const LOOP_START_SECONDS = 1;

/** After this many time constants, a sound that fades cannot be heard anymore. */
const FADE_CONSTANTS = 5;

/** Plays one loop at a time, and a new one comes in while the last one goes out. */
export function createLoopPlayer(
  context: AudioContext,
  output: AudioNode,
  load: SoundLoader,
  fadeSeconds: number,
): (loop: Loop | null) => void {
  const fadeConstant = fadeSeconds / FADE_CONSTANTS;
  let wanted: Loop | null = null;
  let stopCurrent: (() => void) | null = null;

  function begin(buffer: AudioBuffer, { volume, loopSeconds }: Loop): void {
    const source = new AudioBufferSourceNode(context, {
      buffer,
      loop: true,
      loopStart: LOOP_START_SECONDS,
      loopEnd: LOOP_START_SECONDS + loopSeconds,
    });
    const fader = new GainNode(context, { gain: 0 });

    source.connect(fader).connect(output);
    fader.gain.setTargetAtTime(volume, context.currentTime, fadeConstant);
    source.start(0, LOOP_START_SECONDS);
    source.addEventListener("ended", () => fader.disconnect(), { once: true });
    stopCurrent = () => {
      fader.gain.setTargetAtTime(0, context.currentTime, fadeConstant);
      source.stop(context.currentTime + fadeSeconds);
    };
  }

  async function change(loop: Loop): Promise<void> {
    const buffer = await load(loop.url);

    // Another one may have been chosen while this one was on its way.
    if (buffer !== null && wanted === loop) {
      begin(buffer, loop);
    }
  }

  return (loop) => {
    if (loop === wanted) {
      return;
    }

    wanted = loop;
    stopCurrent?.();
    stopCurrent = null;

    if (loop === null) {
      return;
    }

    change(loop).catch((error: unknown) => console.warn("The loop could not start", error));
  };
}
