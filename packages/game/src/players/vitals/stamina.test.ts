import { describe, expect, test } from "bun:test";

import { PLACES } from "../../map/places";
import { stepsIn } from "../../time";
import { STANDING, type Want } from "../command";
import { HEROES } from "../hero";
import { HERO_STATS, placePlayer, type Player } from "../player";
import { stepPlayer } from "../step-player";
import { STAMINA, STAMINA_COSTS } from "./stamina";

/** Somebody who asks for the same thing in every step. */
function insist(player: Player, wants: readonly Want[], seconds: number): Player[] {
  const lived: Player[] = [];
  let last = player;

  for (let step = 0; step < stepsIn(seconds); step += 1) {
    last = stepPlayer(last, { ...STANDING, wants }, []);
    lived.push(last);
  }

  return lived;
}

function countStarts(lived: readonly Player[], kind: Player["action"]["kind"]): number {
  return lived.filter(
    ({ action }) => action.kind === kind && "steps" in action && action.steps === 1,
  ).length;
}

describe("the stamina", () => {
  test.each([
    { hero: "swordswoman", rolls: 5 },
    { hero: "vampireMaid", rolls: 5 },
    { hero: "iceArcher", rolls: 4 },
    { hero: "eclipseMage", rolls: 4 },
    { hero: "bonfireMage", rolls: 4 },
  ] as const)("$rolls rolls in a row empty the one of the $hero", ({ hero, rolls }) => {
    const rested = placePlayer(PLACES.ranch, { hero });

    // The time of a roll holds the first ones, and then the empty bar holds the next one.
    expect(countStarts(insist(rested, ["dodge"], rolls * 0.75), "dodge")).toBe(rolls);
    expect(countStarts(insist(rested, ["dodge"], rolls * 0.75 + 0.5), "dodge")).toBe(rolls);
  });

  test("who goes on asking still rolls again after a while", () => {
    const lived = insist(placePlayer(PLACES.ranch), ["dodge"], 10);

    expect(countStarts(lived, "dodge")).toBeGreaterThan(4);
    expect(countStarts(lived, "dodge")).toBeLessThan(11); // without a cost they would be 13
  });

  test.each(HEROES)("the whole bar of the %s comes back with a rest, and never more", (hero) => {
    const spent = { ...placePlayer(PLACES.ranch, { hero }), stamina: 0 };

    expect(insist(spent, [], 10).at(-1)?.stamina).toBe(HERO_STATS[hero].stamina);
  });

  test("it comes back only after a moment without spending", () => {
    const spent = { ...placePlayer(PLACES.ranch), stamina: 10, windedSteps: 0 };
    const [rolled] = insist({ ...spent, stamina: 50 }, ["dodge"], 0.02);

    expect(rolled?.stamina).toBe(50 - STAMINA_COSTS.dodge);
    expect(rolled?.windedSteps).toBeGreaterThan(0);
    expect(insist(spent, [], 1).at(-1)?.stamina).toBeCloseTo(10 + STAMINA.perSecond);
  });

  test.each(
    // The jump of the runner of the storm needs a mark, so it is tested with him.
    HEROES.flatMap((hero) =>
      (["whirlwind", "dash", "parry"] as const).map((want) => ({ hero, want })),
    ).filter(({ hero, want }) => hero !== "stormRunner" || want !== "parry"),
  )("$hero pays for the $want, and it does not start without enough", ({ hero, want }) => {
    const cost = STAMINA_COSTS[want];
    const player = placePlayer(PLACES.ranch, { hero });
    const [paid] = insist({ ...player, stamina: cost }, [want], 0.02);
    const [refused] = insist({ ...player, stamina: cost - 1 }, [want], 0.02);

    expect(paid?.stamina).toBe(0);
    expect(paid?.action.kind).not.toBe("free");
    expect(refused?.action.kind).toBe("free");
    expect(refused?.waits[want]).toBe(0);
  });

  test("the common attack never stops for the lack of it", () => {
    const tired = { ...placePlayer(PLACES.ranch), stamina: 0 };
    const [attacked] = insist(tired, ["swing"], 0.02);

    expect(attacked?.action.kind).toBe("swing");
  });
});
