import { expect, test } from "bun:test";

import { type ChosenSettings, completeSettings, DEFAULT_SETTINGS } from "./settings";

const NOTHING_CHOSEN: ChosenSettings = {
  hasShake: null,
  hasNumbers: null,
  hasBigCursor: null,
  hasFps: null,
  hasPing: null,
  hudSize: null,
  quality: null,
  musicVolume: null,
  soundVolume: null,
};

test("who never chose has the usual settings", () => {
  expect(completeSettings(NOTHING_CHOSEN, false)).toEqual(DEFAULT_SETTINGS);
});

test("what the person chose wins, also when it is to turn something off", () => {
  const chosen = {
    hasShake: false,
    hasNumbers: false,
    hasBigCursor: true,
    hasFps: true,
    hasPing: false,
    hudSize: 70,
    quality: "light",
    musicVolume: 0,
    soundVolume: 25,
  } as const;

  expect(completeSettings(chosen, false)).toEqual(chosen);
});

test("less movement in the system takes the shaking away, until the person chooses it", () => {
  expect(completeSettings(NOTHING_CHOSEN, true).hasShake).toBe(false);
  expect(completeSettings({ ...NOTHING_CHOSEN, hasShake: true }, true).hasShake).toBe(true);
});
