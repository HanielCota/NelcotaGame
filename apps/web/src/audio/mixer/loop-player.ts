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

  return selectLoop(load, begin, () => {
    stopCurrent?.();
    stopCurrent = null;
  });
}

/** Only the current selection may start or retry, even after switching away and back. */
export function selectLoop(
  load: SoundLoader,
  begin: (buffer: AudioBuffer, loop: Loop) => void,
  stop: () => void,
  delays: readonly number[] = [1000, 2000, 4000, 8000, 16000],
): (loop: Loop | null) => void {
  let wanted: Loop | null = null;
  let revision = 0;
  let retry: ReturnType<typeof setTimeout> | undefined;

  function change(loop: Loop, requested: number, attempt: number): void {
    load(loop.url)
      .then((buffer) => {
        if (requested !== revision) {
          return;
        }

        if (buffer !== null) {
          begin(buffer, loop);

          return;
        }

        const delay = delays[attempt];

        if (delay !== undefined) {
          retry = setTimeout(() => change(loop, requested, attempt + 1), delay);
        }
      })
      .catch((error: unknown) => console.warn("The loop could not start", error));
  }

  return (loop) => {
    if (loop === wanted) {
      return;
    }

    clearTimeout(retry);
    wanted = loop;
    revision += 1;
    stop();

    if (loop !== null) {
      change(loop, revision, 0);
    }
  };
}
