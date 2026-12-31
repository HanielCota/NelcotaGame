const LOAD_TIMEOUT_MS = 30_000;

/** Returns null when a sound did not come. The game goes on without that one. */
export type SoundLoader = (url: string) => Promise<AudioBuffer | null>;

/** Share pending and decoded files. A later selection can retry a missing file. */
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
    const existing = known.get(url);

    if (existing !== undefined) {
      return existing;
    }

    const loading = load(url).then((buffer) => {
      if (buffer === null) {
        known.delete(url);
      }

      return buffer;
    });

    known.set(url, loading);

    return loading;
  };
}
