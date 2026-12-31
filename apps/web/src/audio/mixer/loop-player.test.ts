import { expect, mock, test } from "bun:test";

import { selectLoop } from "./loop-player";

const theme = { url: "theme", volume: 1, loopSeconds: 30 };

test("only the latest selection starts after a shared download resolves", async () => {
  const file = Promise.withResolvers<string>();
  const begin = mock();
  const choose = selectLoop(() => file.promise, begin, mock());

  choose(theme);
  choose(null);
  choose(theme);
  file.resolve("ready");
  await file.promise;

  expect(begin).toHaveBeenCalledTimes(1);
  expect(begin).toHaveBeenCalledWith("ready", theme);
});

test("repeating a missing loop every frame schedules only the bounded retries", async () => {
  const load = mock(() => Promise.resolve(null));
  const choose = selectLoop(load, mock(), mock(), [1, 2]);

  for (let frame = 0; frame < 500; frame += 1) {
    choose(theme);
  }

  expect(load).toHaveBeenCalledTimes(1);
  await Bun.sleep(50);
  expect(load).toHaveBeenCalledTimes(3);
});

test("a late failure cannot retry a loop after it was stopped", async () => {
  const pending = Promise.withResolvers<null>();
  const load = mock(() => pending.promise);
  const choose = selectLoop(load, mock(), mock(), [1]);

  choose(theme);
  choose(null);
  pending.resolve(null);
  await Bun.sleep(20);
  expect(load).toHaveBeenCalledTimes(1);
});
