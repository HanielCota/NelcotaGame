import { describe, expect, test } from "bun:test";

import { DEFAULT_SETTINGS, QUALITIES, readSettings, type Settings } from "./settings";

function read(text: string | null): Settings {
  return readSettings(text, DEFAULT_SETTINGS);
}

describe("saved settings", () => {
  test("without anything saved, the usual ones count", () => {
    expect(read(null)).toEqual(DEFAULT_SETTINGS);
  });

  test("what the person chose comes back", () => {
    const chosen: Settings = {
      hasShake: false,
      hasNumbers: false,
      hasBigCursor: true,
      quality: "light",
    };

    expect(read(JSON.stringify(chosen))).toEqual(chosen);
  });

  test("a wrong value does not spoil the others", () => {
    const kept = JSON.stringify({
      hasShake: "no",
      hasNumbers: false,
      hasBigCursor: 48,
      quality: "ultra",
    });

    expect(read(kept)).toEqual({ ...DEFAULT_SETTINGS, hasNumbers: false });
  });

  test("a setting that was never saved follows the system", () => {
    const usual = { ...DEFAULT_SETTINGS, hasShake: false };

    expect(readSettings(JSON.stringify({ quality: "medium" }), usual)).toEqual({
      ...usual,
      quality: "medium",
    });
  });

  test.each([...QUALITIES])("the quality %p is accepted", (quality) => {
    expect(read(JSON.stringify({ quality })).quality).toBe(quality);
  });

  test.each(["", "null", "7", "[]", "{", `{"other":"${"x".repeat(600)}"}`])(
    "strange text falls back to the usual ones: %p",
    (text) => {
      expect(read(text)).toEqual(DEFAULT_SETTINGS);
    },
  );
});
