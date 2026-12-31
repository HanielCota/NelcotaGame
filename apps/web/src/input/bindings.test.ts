import { describe, expect, test } from "bun:test";

import { HEROES, WANTS } from "@nelcota/game";

import { bindingsOf } from "./bindings";

describe.each(HEROES)("the controls of %s", (hero) => {
  test("never give the same key or button to two commands", () => {
    const actions = bindingsOf(hero);
    const keys = actions.flatMap((action) => action.keys);

    expect(new Set(actions.map(({ want }) => want)).size).toBe(actions.length);
    expect(new Set(keys).size).toBe(keys.length);
    expect(new Set(actions.map(({ pad }) => pad)).size).toBe(actions.length);
    expect(actions.map(({ mouse }) => mouse).filter((mouse) => mouse !== undefined)).toEqual([
      1, 2,
    ]);
  });
});

test("the paper angel has a key for every command, and the others for the ones that they have", () => {
  const own = new Set(["clones", "bomb"]);
  const wantsOf = (hero: "paperAngel" | "swordswoman") =>
    bindingsOf(hero)
      .map(({ want }) => want)
      .toSorted();

  expect(wantsOf("paperAngel")).toEqual(WANTS.toSorted());
  expect(wantsOf("swordswoman")).toEqual(WANTS.filter((want) => !own.has(want)).toSorted());
});

test("his powers take the places of the drink and of the chat", () => {
  const keyOf = (hero: "paperAngel" | "swordswoman", code: string) =>
    bindingsOf(hero).find(({ keys }) => keys.includes(code))?.want;

  expect(["KeyF", "KeyC", "KeyG"].map((code) => keyOf("paperAngel", code))).toEqual([
    "clones",
    "bomb",
    "drink",
  ]);
  expect(["KeyF", "KeyC", "KeyG"].map((code) => keyOf("swordswoman", code))).toEqual([
    "drink",
    undefined,
    "drink",
  ]);
});
