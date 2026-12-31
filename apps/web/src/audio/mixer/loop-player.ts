import type { Howl } from "howler";

import type { SoundLoader } from "./sound-loader";

export interface Loop {
  readonly url: string;
  readonly volume: number;
  readonly loopSeconds: number;
}

function fade(sound: Howl, id: number, target: number, milliseconds: number): void {
  const from = sound.volume(id);

  if (typeof from === "number" && from !== target) {
    sound.fade(from, target, milliseconds, id);

    return;
  }

  sound.volume(target, id);
}

/** Howler plays the trimmed sprite. Each selection owns its own playback ID, even on a quick return. */
export function createLoopPlayer(load: SoundLoader, fadeMs: number, initial: number) {
  let gain = initial;
  let current: { sound: Howl; id: number; volume: number } | undefined;

  function begin(sound: Howl, { volume }: Loop): void {
    const id = sound.play("repeat");

    current = { sound, id, volume };
    fade(sound, id, volume * gain, fadeMs);
  }

  function stop(): void {
    if (current === undefined) {
      return;
    }

    const { sound, id } = current;

    current = undefined;
    fade(sound, id, 0, fadeMs);
    setTimeout(() => sound.stop(id), fadeMs);
  }

  return {
    select: selectLoop(load, begin, stop),
    setGain(next: number, milliseconds: number) {
      gain = next;

      if (current !== undefined) {
        const { sound, id, volume } = current;

        fade(sound, id, volume * gain, milliseconds);
      }
    },
  };
}

/** Only the current selection may start or retry, even after switching away and back. */
export function selectLoop<Sound>(
  load: (file: Loop) => Promise<Sound | null>,
  begin: (sound: Sound, loop: Loop) => void,
  stop: () => void,
  delays: readonly number[] = [1000, 2000, 4000, 8000, 16000],
): (loop: Loop | null) => void {
  let wanted: Loop | null = null;
  let revision = 0;
  let retry: ReturnType<typeof setTimeout> | undefined;

  function change(loop: Loop, requested: number, attempt: number): void {
    load(loop)
      .then((sound) => {
        if (requested !== revision) {
          return;
        }

        if (sound !== null) {
          begin(sound, loop);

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
