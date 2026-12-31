import { describe, expect, test } from "bun:test";

import {
  circle,
  type EnemyKind,
  type MatchEvent,
  type Phase,
  type StrikeKind,
} from "@nelcota/game";

import { chooseCues, hearFrom } from "./cues";
import { createHeardMatch, nameOf } from "./heard-match-sample";

const ME = "me";
const HERE = { x: 3, z: 4 };

function namesOf(event: MatchEvent, phase: Phase = 1): string[] {
  return chooseCues(createHeardMatch({ events: [event], phase }), ME).map(({ name }) => name);
}

function hit(strike: StrikeKind, foe: string): MatchEvent {
  return { kind: "hit", who: ME, strike, foe, damage: 10, from: HERE, ...HERE };
}

function defeat(enemy: EnemyKind, coins = 2): MatchEvent {
  return { kind: "defeated", who: ME, foe: "foe", enemy, height: 0, coins, ...HERE };
}

describe("a blow that takes somebody", () => {
  const match = createHeardMatch();

  test("sounds heavier in a boss than in a cashew or in a dummy", () => {
    expect(namesOf(hit("swing", nameOf(match, "cashew")))).toEqual(["hit"]);
    expect(namesOf(hit("swing", "a dummy"))).toEqual(["hit"]);
    expect(namesOf(hit("swing", nameOf(match, "stoneCashew")))).toEqual(["bossHit"]);
  });

  test("sounds like ice when it is of ice, also in a boss", () => {
    expect(namesOf(hit("iceArrow", nameOf(match, "stoneCashew")))).toEqual(["iceHit"]);
    expect(namesOf(hit("winterArrow", nameOf(match, "cashew")))).toEqual(["iceBreak"]);
  });

  test("says nothing when its landing already did", () => {
    expect(namesOf(hit("skySword", nameOf(match, "cashew")))).toEqual([]);
    expect(namesOf({ kind: "landed", who: ME, strike: "skySword", from: HERE, to: HERE })).toEqual([
      "skyLand",
      "skyPart",
    ]);
  });
});

describe("the bound trees and the ritual", () => {
  const strike = (isCracked: boolean): MatchEvent => ({
    kind: "barkStruck",
    who: ME,
    boss: "queenNut",
    isCracked,
    ...HERE,
  });

  test("a bark sounds as metal while its boss lives, and as a blow when it cracks", () => {
    expect(namesOf(strike(false))).toEqual(["deflect"]);
    expect(namesOf(strike(true))).toEqual(["hit"]);
  });

  test("a free tree is good news, and the full sun ends with the roar of the last boss", () => {
    expect(namesOf({ kind: "treeFreed", who: ME, boss: "queenNut", ...HERE })).toContain("blessed");
    expect(namesOf({ kind: "sunFilled", ...HERE }).at(-1)).toBe("bossAngry");
  });
});

describe("a defeat", () => {
  test("gives a coin, and good news when it is a boss", () => {
    expect(namesOf(defeat("cashew"))).toEqual(["cashewDefeated", "coin"]);
    expect(namesOf(defeat("cashew", 0))).toEqual(["cashewDefeated"]);
    expect(namesOf(defeat("queenNut"))).toEqual(["bossDefeated", "questDone", "coin"]);
  });

  test("of the last boss of any phase is not the victory yet, because a chestnut is left", () => {
    expect(namesOf(defeat("kingCashew"), 3)).toContain("questDone");
    expect(namesOf(defeat("coconutKing"), 4)).toContain("questDone");
    expect(namesOf(defeat("cajuBravo"), 6)).toEqual(["bossDefeated", "questDone", "coin"]);
  });
});

test("only the own power is announced", () => {
  expect(namesOf({ kind: "powerFull", who: ME })).toEqual(["powerFull"]);
  expect(namesOf({ kind: "powerFull", who: "bia" })).toEqual([]);
});

test("a wound of a friend is lower than the own one", () => {
  const events: MatchEvent[] = [ME, "bia"].map((who) => ({
    kind: "hurt",
    who,
    damage: 5,
    ...HERE,
  }));

  expect(chooseCues(createHeardMatch({ events }), ME).map(({ share }) => share)).toEqual([1, 0.5]);
});

test("a blast is louder from a boss or a bomb", () => {
  const match = createHeardMatch();

  function blastOf(kind: string): string[] {
    return namesOf({
      kind: "blast",
      foe: nameOf(match, kind),
      attack: null,
      shape: circle(HERE, 2),
      damage: 5,
      isThrown: false,
      ...HERE,
    });
  }

  expect(["cashew", "greenNut", "bombCashew", "mudCashew"].map(blastOf).flat()).toEqual([
    "blast",
    "blast",
    "bossBlast",
    "bossBlast",
  ]);
});

describe("a place", () => {
  test("is heard from its own side", () => {
    expect(hearFrom(HERE, { x: HERE.x + 5, z: HERE.z }).side).toBeGreaterThan(0);
    expect(hearFrom(HERE, { x: HERE.x - 5, z: HERE.z }).side).toBeLessThan(0);
    expect(hearFrom(HERE, HERE)).toEqual({ side: 0, share: 1 });
  });

  test("gets lower with the distance, and never goes only to one ear", () => {
    const far = hearFrom(HERE, { x: HERE.x + 60, z: HERE.z });

    expect(far.share).toBeLessThan(0.1);
    expect(far.side).toBeLessThan(1);
  });
});

test("the moons sound when they close, and the small eclipses once for all of them", () => {
  const names = (["lunarSeal", "eclipseBurst", "eclipseBeam"] as const).map((strike) =>
    namesOf({ kind: "landed", who: ME, strike, from: HERE, to: HERE }),
  );

  expect(names).toEqual([["moonClose"], ["eclipseBurst"], []]);
  expect(namesOf(hit("eclipseBeam", "a dummy"))).toEqual([]);
  expect(namesOf(hit("eclipseBurst", "a dummy"))).toEqual([]);
  expect(namesOf(hit("astralDart", "a dummy"))).toEqual(["starHit"]);
});

test("a blessing sounds when it is chosen, and the lightning once for everybody that it hits", () => {
  expect(namesOf({ kind: "blessed", who: ME, blessing: "thunder", ...HERE })).toEqual(["blessed"]);
  expect(namesOf({ kind: "landed", who: ME, strike: "thunder", from: HERE, to: HERE })).toEqual([
    "thunder",
  ]);
  expect(namesOf(hit("thunder", "a dummy"))).toEqual([]);
  expect(namesOf(hit("ember", "a dummy"))).toEqual([]);
});

test("the bird of the ranch laughs from where it flies, and is quiet the rest of the time", () => {
  expect(chooseCues(createHeardMatch({ laugh: HERE }), ME)).toEqual([
    { name: "riquinhoLaugh", spot: HERE },
  ]);
  expect(chooseCues(createHeardMatch({ laugh: null }), ME)).toEqual([]);
});

test("the blood that heals sounds when it arrives, and is quiet for who is already whole", () => {
  function drinkOf(health: number, isOpening: boolean, sources = [HERE]): unknown {
    const event: MatchEvent = { kind: "fed", who: ME, health, isOpening, sources, ...HERE };

    return chooseCues(createHeardMatch({ events: [event] }), ME);
  }

  const heal = { name: "heal", spot: HERE };

  expect(drinkOf(15, true)).toEqual([{ ...heal, share: 1, waitSeconds: 0.45 }]);
  expect(drinkOf(2, false)).toEqual([{ ...heal, share: 0.4, waitSeconds: 0.45 }]);
  expect(drinkOf(10, true, [])).toEqual([{ ...heal, share: 1, waitSeconds: 0 }]);
  expect(drinkOf(0, true)).toEqual([]);
});
