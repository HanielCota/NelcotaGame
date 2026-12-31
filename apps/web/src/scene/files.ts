import { DefaultLoadingManager } from "three";

const LOAD_LIMIT_MS = 90_000;

/** A new map or hero can time out independently without cancelling a teammate's model. */
export async function loadExtra<T>(
  load: () => Promise<T>,
  limit = AbortSignal.timeout(LOAD_LIMIT_MS),
): Promise<T> {
  const expired = Promise.withResolvers<never>();
  const stop = (): void => expired.reject(limit.reason);

  limit.throwIfAborted();
  limit.addEventListener("abort", stop, { once: true });
  try {
    return await Promise.race([load(), expired.promise]);
  } finally {
    limit.removeEventListener("abort", stop);
  }
}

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
  limit.throwIfAborted();
  DefaultLoadingManager.onProgress = (_url, loaded, total) => {
    onShare(loaded / total);
  };

  try {
    return await loadExtra(load, limit);
  } catch (error) {
    DefaultLoadingManager.abort();

    throw error;
  } finally {
    DefaultLoadingManager.onProgress = previous;
  }
}
