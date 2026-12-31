import { expect, test } from "bun:test";

import { EMBER_CLOAK } from "@nelcota/game";

import { Shell } from "./ember-cloak";

const WHOLE = { owner: "ana", health: EMBER_CLOAK.holds, steps: 0 };

test("the shell opens, gets thin with each blow, and goes away by itself", () => {
  const shell = new Shell();

  shell.follow(null, 1);
  expect(shell).toMatchObject({ shown: 0, hit: 0 });

  shell.follow(WHOLE, 1);
  expect(shell).toMatchObject({ shown: 1, strength: 1, hit: 0 });

  shell.follow({ ...WHOLE, health: EMBER_CLOAK.holds / 2 }, 0.01);
  expect(shell).toMatchObject({ strength: 0.5, hit: 1 });

  shell.follow(null, 0.01);
  expect(shell.shown).toBeWithin(0.5, 1);

  shell.follow(null, 1);
  expect(shell).toMatchObject({ shown: 0, hit: 0 });
});
