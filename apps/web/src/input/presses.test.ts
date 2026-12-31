import { describe, expect, test } from "bun:test";

import { Presses } from "./presses";

describe("a skill that goes to a place", () => {
  test("shows its reach while it is held, and is used once when it is released", () => {
    const presses = new Presses();

    presses.hold("dash", "KeyQ");

    expect(presses.readAimedSkill()).toBe("dash");
    expect(presses.take()).toEqual([]);

    presses.release("KeyQ");

    expect(presses.readAimedSkill()).toBeNull();
    expect(presses.take()).toEqual(["dash"]);
    expect(presses.take()).toEqual([]);
  });

  test("is not used when it is cancelled, when another one takes its place or when she rolls", () => {
    const presses = new Presses();

    presses.hold("dash", "KeyQ");
    presses.cancelAim();
    presses.release("KeyQ");

    expect(presses.take()).toEqual([]);

    presses.hold("dash", "KeyQ");
    presses.hold("skySword", "KeyR");
    presses.release("KeyQ");

    expect(presses.readAimedSkill()).toBe("skySword");
    expect(presses.take()).toEqual([]);

    presses.hold("dodge", "Space");
    presses.release("KeyR");

    expect(presses.take()).toEqual(["dodge"]);
  });

  test("shows its reach when the mouse is over its button, and a held one comes first", () => {
    const presses = new Presses();

    presses.pointAt("whirlwind");

    expect(presses.readAimedSkill()).toBe("whirlwind");

    presses.hold("dash", "KeyQ");

    expect(presses.readAimedSkill()).toBe("dash");

    presses.cancelAll();

    expect(presses.readAimedSkill()).toBeNull();

    presses.pointAt("parry");

    expect(presses.readAimedSkill()).toBeNull();
  });
});

test.each(["whirlwind", "dash", "skySword"] as const)(
  "pressing the attack gives up on a %s that is being aimed, without attacking",
  (skill) => {
    const presses = new Presses();

    presses.hold(skill, "skill");
    presses.hold("swing", "mouse left");

    expect(presses.readAimedSkill()).toBeNull();
    expect(presses.take()).toEqual([]);

    presses.release("mouse left");
    presses.release("skill");

    expect(presses.take()).toEqual([]);

    presses.hold("swing", "mouse left");

    expect(presses.take()).toEqual(["swing"]);
  },
);

test("the attack repeats until its last holder lets it go, also while a skill is aimed", () => {
  const presses = new Presses();

  presses.hold("swing", "mouse left");
  presses.hold("swing", "KeyJ");
  presses.hold("whirlwind", "mouse right");
  presses.take();
  presses.release("KeyJ");

  expect(presses.take()).toEqual(["swing"]);

  presses.release("mouse right");

  expect(presses.take()).toEqual(["whirlwind", "swing"]);

  presses.release("mouse left");

  expect(presses.take()).toEqual([]);
});

describe("a move that lasts", () => {
  test("starts on the way down, and lasts until its button goes up", () => {
    const presses = new Presses();

    presses.playWith("gravityMage");
    presses.hold("whirlwind", "mouse right");

    expect(presses.take()).toEqual(["whirlwind"]);
    expect(presses.take()).toEqual([]);
    expect(presses.isHolding()).toBe(true);
    expect(presses.readAimedSkill()).toBeNull();

    presses.hold("swing", "mouse left");

    expect(presses.take()).toEqual(["swing"]);
    expect(presses.isHolding()).toBe(true);

    presses.release("mouse right");

    expect(presses.isHolding()).toBe(false);
  });

  test("ends when a window covers the game, and with another hero", () => {
    const presses = new Presses();

    presses.playWith("gravityMage");
    presses.hold("whirlwind", "mouse right");
    presses.cancelAll();

    expect(presses.isHolding()).toBe(false);

    presses.hold("whirlwind", "mouse right");
    presses.playWith("swordswoman");

    expect(presses.isHolding()).toBe(false);
  });
});
