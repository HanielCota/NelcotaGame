import { describe, expect, test } from "bun:test";

import { NO_LEVELS } from "@nelcota/game";

import {
  MAX_COINS,
  readPreferenceChange,
  readPreferences,
  readProfile,
  readServerMessage,
} from "./protocol";

const NOTHING_CHOSEN = {
  hero: null,
  hasLearnedSteps: null,
  hasShake: null,
  hasNumbers: null,
  hasBigCursor: null,
  quality: null,
};
const NO_GOODS = { drinks: 0, outfits: [], worn: { swordswoman: null, iceArcher: null } };
const NO_HERO_LEVELS = { swordswoman: NO_LEVELS, iceArcher: NO_LEVELS };

describe("what was kept about somebody", () => {
  test("is nothing in the beginning, and a wrong choice does not spoil the others", () => {
    expect(readPreferences()).toEqual(NOTHING_CHOSEN);
    expect(readPreferences({ hero: "hunter", quality: "ultra", hasShake: false })).toEqual({
      ...NOTHING_CHOSEN,
      hasShake: false,
    });
  });
});

describe("a change of the preferences", () => {
  test("has only what changed", () => {
    expect(readPreferenceChange('{"quality":"light"}')).toEqual({ quality: "light" });
  });

  test.each([
    '{"hero":"king"}',
    '{"coins":5}',
    '{"hasShake":null}',
    '[{"quality":"light"}]',
    "null",
    "{",
    `{"quality":"light"${" ".repeat(600)}}`,
  ])("is refused as %p", (text) => {
    expect(readPreferenceChange(text)).toBeNull();
  });
});

describe("the coins", () => {
  test.each([
    [0, true],
    [MAX_COINS, true],
    [MAX_COINS + 1, false],
    [-1, false],
    [1.5, false],
    ["5", false],
    [null, false],
  ])("%p in a message is accepted: %p", (coins, isAccepted) => {
    const profile = readProfile(
      JSON.stringify({
        coins,
        preferences: NOTHING_CHOSEN,
        levels: NO_HERO_LEVELS,
        goods: NO_GOODS,
      }),
    );
    const message = readServerMessage(JSON.stringify({ kind: "coins", coins }));

    expect(profile !== null).toBe(isAccepted);
    expect(message !== null).toBe(isAccepted);
  });
});
