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
  hasFps: null,
  hasPing: null,
  hudSize: null,
  quality: null,
  hasTeamEffects: null,
  hasShadows: null,
  hasDecoration: null,
  sharpness: null,
  frameLimit: null,
  musicVolume: null,
  soundVolume: null,
};
const NO_GOODS = {
  drinks: 0,
  purchases: 0,
  outfits: [],
  worn: {
    swordswoman: null,
    iceArcher: null,
    vampireMaid: null,
    eclipseMage: null,
    bonfireMage: null,
    gravityMage: null,
    leafSwordsman: null,
    stormRunner: null,
  },
};
const NO_HERO_LEVELS = {
  swordswoman: NO_LEVELS,
  iceArcher: NO_LEVELS,
  vampireMaid: NO_LEVELS,
  eclipseMage: NO_LEVELS,
  bonfireMage: NO_LEVELS,
  gravityMage: NO_LEVELS,
  leafSwordsman: NO_LEVELS,
  stormRunner: NO_LEVELS,
};

describe("what was kept about somebody", () => {
  test("is nothing in the beginning, and a wrong choice does not spoil the others", () => {
    expect(readPreferences()).toEqual(NOTHING_CHOSEN);
    expect(
      readPreferences({ hero: "hunter", quality: "ultra", hudSize: 7, hasShake: false }),
    ).toEqual({
      ...NOTHING_CHOSEN,
      hasShake: false,
    });
  });
});

describe("a change of the preferences", () => {
  test("has only what changed", () => {
    expect(readPreferenceChange('{"quality":"light"}')).toEqual({ quality: "light" });
  });

  test.each([60, 65, 100])("may make the HUD as big as %p percent", (hudSize) => {
    expect(readPreferenceChange(JSON.stringify({ hudSize }))).toEqual({ hudSize });
  });

  test.each([0, 5, 100])("may put the music at %p percent", (musicVolume) => {
    expect(readPreferenceChange(JSON.stringify({ musicVolume }))).toEqual({ musicVolume });
  });

  test.each([
    { sharpness: 50 },
    { sharpness: 100 },
    { frameLimit: 0 },
    { frameLimit: 60 },
    { hasTeamEffects: false, hasShadows: false, hasDecoration: false },
  ])("may make the game lighter with %p", (change) => {
    expect(readPreferenceChange(JSON.stringify(change))).toEqual(change);
  });

  test.each([
    '{"sharpness":40}',
    '{"sharpness":110}',
    '{"sharpness":75}',
    '{"frameLimit":-1}',
    '{"frameLimit":45}',
    '{"frameLimit":"30"}',
    '{"hasTeamEffects":0}',
    '{"hasShadows":null}',
    '{"hasDecoration":"no"}',
    '{"musicVolume":-5}',
    '{"soundVolume":105}',
    '{"soundVolume":52}',
    '{"musicVolume":"60"}',
    '{"hudSize":55}',
    '{"hudSize":105}',
    '{"hudSize":72}',
    '{"hudSize":80.5}',
    '{"hudSize":"80"}',
    '{"hero":"king"}',
    '{"coins":5}',
    '{"hasShake":null}',
    '{"hasFps":1}',
    '{"hasPing":"false"}',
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
