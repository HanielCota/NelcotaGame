import { expect, mock, test } from "bun:test";

import { DefaultLoadingManager } from "three";

import { loadFiles } from "./files";

test("only the files of the starting scene report loading progress", async () => {
  const progress = mock();
  const previous = DefaultLoadingManager.onProgress;

  const scene = await loadFiles(() => {
    DefaultLoadingManager.onProgress?.("hero", 1, 2);

    return Promise.resolve("ready");
  }, progress);

  expect(scene).toBe("ready");
  expect(progress).toHaveBeenCalledWith(0.5);
  expect(DefaultLoadingManager.onProgress).toBe(previous);
});

test("a stalled loader releases the screen and aborts outstanding file requests", async () => {
  const previous = DefaultLoadingManager.onProgress;
  const files = DefaultLoadingManager.abortController.signal;
  const limit = new AbortController();
  const stalled = Promise.withResolvers<void>();
  const loading = loadFiles(() => stalled.promise, mock(), limit.signal);

  limit.abort(new Error("Too slow"));
  await expect(loading).rejects.toThrow("Too slow");
  expect(files.aborted).toBe(true);
  expect(DefaultLoadingManager.onProgress).toBe(previous);
  stalled.resolve();
});
