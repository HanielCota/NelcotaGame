import { Howl } from "howler";
import pMemoize from "p-memoize";

const LOAD_TIMEOUT_MS = 30_000;
/** Skip the silence at the edge of the MP3 when jumping back to the start. */
const LOOP_START_MS = 1000;

interface SoundFile {
  readonly url: string;
  readonly loopSeconds?: number;
}

export type SoundLoader = (file: SoundFile) => Promise<Howl | null>;

async function loadSound({ url, loopSeconds }: SoundFile): Promise<Howl | null> {
  const ready = Promise.withResolvers<void>();
  const sound = new Howl({
    src: [url],
    preload: false,
    volume: 0,
    sprite: loopSeconds === undefined ? {} : { repeat: [LOOP_START_MS, loopSeconds * 1000, true] },
    onload: () => ready.resolve(),
    onloaderror: (_id, error) => ready.reject(error),
  });
  const timer = setTimeout(
    () => ready.reject(new Error("Sound loading timed out")),
    LOAD_TIMEOUT_MS,
  );

  try {
    sound.load();
    await ready.promise;

    return sound;
  } catch (error) {
    sound.unload();
    console.warn(`The sound ${url} could not be loaded`, error);

    return null;
  } finally {
    clearTimeout(timer);
  }
}

/** Share a single Howl across simultaneous requests, leaving failures available to retry. */
export function createSoundLoader(): SoundLoader {
  return pMemoize(loadSound, {
    cacheKey: ([file]) => file.url,
    shouldCache: (sound) => sound !== null,
  });
}
