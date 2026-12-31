import { DefaultLoadingManager } from "three";

const LOAD_LIMIT_MS = 90_000;

/**
 * Tells how much of the files of the scene already arrived, from 0 to 1. The share may go back,
 * because a model only tells which textures it has after it arrives.
 */
export async function loadFiles<T>(
  load: () => Promise<T>,
  onShare: (share: number) => void,
  limit = AbortSignal.timeout(LOAD_LIMIT_MS),
): Promise<T> {
  const previous = DefaultLoadingManager.onProgress;
  const expired = Promise.withResolvers<never>();
  const stop = (): void => expired.reject(limit.reason);

  limit.throwIfAborted();
  limit.addEventListener("abort", stop, { once: true });
  DefaultLoadingManager.onProgress = (_url, loaded, total) => {
    onShare(loaded / total);
  };

  try {
    // Some image loaders ignore cancellation. They must not hold the retry screen hostage.
    return await Promise.race([load(), expired.promise]);
  } catch (error) {
    DefaultLoadingManager.abort();

    throw error;
  } finally {
    limit.removeEventListener("abort", stop);
    DefaultLoadingManager.onProgress = previous;
  }
}
