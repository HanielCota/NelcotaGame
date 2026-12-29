import { DefaultLoadingManager } from "three";

/**
 * Tells how much of the files of the scene already arrived, from 0 to 1. The share may go back,
 * because a model only tells which textures it has after it arrives.
 */
export function watchFiles(onShare: (share: number) => void): void {
  DefaultLoadingManager.onProgress = (_url, loaded, total) => {
    onShare(loaded / total);
  };
}
