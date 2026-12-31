const LOAD_TIMEOUT_MS = 30_000;

/** Returns null when a sound did not come. The game goes on without that one. */
export type SoundLoader = (url: string) => Promise<AudioBuffer | null>;

/** Each file is fetched once, no matter how many times it plays. */
export function createSoundLoader(context: BaseAudioContext): SoundLoader {
  const known = new Map<string, Promise<AudioBuffer | null>>();

  async function load(url: string): Promise<AudioBuffer | null> {
    try {
      const response = await fetch(url, { signal: AbortSignal.timeout(LOAD_TIMEOUT_MS) });

      if (!response.ok) {
        throw new Error(`The sound answered with status ${response.status}`);
      }

      return await context.decodeAudioData(await response.arrayBuffer());
    } catch (error) {
      console.warn(`The sound ${url} could not be loaded`, error);

      return null;
    }
  }

  return (url) => {
    const loading = known.get(url) ?? load(url);

    known.set(url, loading);

    return loading;
  };
}
