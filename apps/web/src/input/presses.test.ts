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

describe("a skill that needs no aim", () => {
  test("starts on the way down, and nobody has to hold its button", () => {
    const presses = new Presses();

    presses.playWith("engraver");
    presses.hold("whirlwind", "mouse right");

    expect(presses.take()).toEqual(["whirlwind"]);
    expect(presses.readAimedSkill()).toBeNull();

    presses.release("mouse right");

    expect(presses.take()).toEqual([]);

    presses.hold("swing", "mouse left");

    expect(presses.take()).toEqual(["swing"]);
  });

  test("an attack that was already held waits for a new press", () => {
    const presses = new Presses();

    presses.playWith("engraver");
    presses.hold("swing", "mouse left");
    presses.take();
    presses.hold("dash", "KeyQ");

    expect(presses.take()).toEqual(["dash"]);
    expect(presses.take()).toEqual([]);

    presses.hold("swing", "mouse left");
    presses.take();
    presses.hold("parry", "KeyE");

    expect(presses.take()).toEqual(["parry"]);
  });

  test("an attack that ends nothing goes on by itself", () => {
    const presses = new Presses();

    presses.playWith("engraver");
    presses.hold("swing", "mouse left");
    presses.take();
    presses.hold("whirlwind", "mouse right");

    expect(presses.take()).toEqual(["whirlwind", "swing"]);
    expect(presses.take()).toEqual(["swing"]);
  });

  test("the swordsman of the leaves changes his stage and calls his leaves on the way down", () => {
    const presses = new Presses();

    presses.playWith("leafSwordsman");
    presses.hold("form", "KeyV");
    presses.hold("whirlwind", "mouse right");
    presses.hold("dash", "KeyQ");

    expect(presses.take()).toEqual(["form", "whirlwind"]);
    expect(presses.readAimedSkill()).toBe("dash"); // a place still needs an aim
  });

  test("the same button still aims for the other heroes", () => {
    const presses = new Presses();

    presses.playWith("swordswoman");
    presses.hold("whirlwind", "mouse right");

    expect(presses.take()).toEqual([]);
    expect(presses.readAimedSkill()).toBe("whirlwind");
  });
});

describe("a skill that grows while its button is down", () => {
  function playRaizen(): Presses {
    const presses = new Presses();

    presses.playWith("stormRunner");

    return presses;
  }

  test("is asked for on the way down and on the way up, and shows its reach in between", () => {
    const presses = playRaizen();

    presses.hold("dash", "KeyQ");
    expect(presses.take()).toEqual(["dash"]);
    expect(presses.readAimedSkill()).toBe("dash");
    expect(presses.take()).toEqual([]);

    presses.release("KeyQ");
    expect(presses.take()).toEqual(["dash"]);
    expect(presses.readAimedSkill()).toBeNull();
    expect(presses.take()).toEqual([]);
  });

  test("a press shorter than a picture still has two ends", () => {
    const presses = playRaizen();

    presses.hold("dash", "KeyQ");
    presses.release("KeyQ");

    expect([presses.take(), presses.take(), presses.take()]).toEqual([["dash"], ["dash"], []]);
  });

  test("sliding off the charged button clears the preview without an early throw", () => {
    const presses = playRaizen();

    presses.hold("dash", "button dash");
    expect(presses.take()).toEqual(["dash"]);
    presses.cancel("button dash");
    expect(presses.readAimedSkill()).toBeNull();

    presses.release("button dash");
    expect(presses.take()).toEqual([]);
  });

  test("stays in the hand while he attacks, throws and jumps", () => {
    const presses = playRaizen();

    presses.hold("swing", "mouse left");
    presses.hold("dash", "KeyQ");
    presses.take();
    presses.hold("whirlwind", "mouse right");
    presses.release("mouse right");
    presses.hold("parry", "KeyE");

    expect(new Set(presses.take())).toEqual(new Set(["whirlwind", "parry", "swing"]));

    presses.release("KeyQ");

    expect(presses.take()).toContain("dash");
  });
});
