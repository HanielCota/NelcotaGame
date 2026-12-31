import { expect, mock, test } from "bun:test";

import { selectLoop } from "./loop-player";

const theme = { url: "theme", volume: 1, loopSeconds: 30 };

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
