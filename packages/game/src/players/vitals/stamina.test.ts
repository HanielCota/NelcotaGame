import { describe, expect, test } from "bun:test";

import { PLACES } from "../../map/places";
import { createMatch } from "../../match";
import { stepsIn } from "../../time";
import { STANDING, type Want } from "../command";
import { HEROES } from "../hero";
import { FULL_STAMINA, placePlayer, type Player } from "../player";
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
  test("three rolls in a row empty it, and the fourth one has to wait", () => {
    const rested = placePlayer(PLACES.ranch);

    expect(countStarts(insist(rested, ["dodge"], 1.6), "dodge")).toBe(3);
    expect(countStarts(insist(rested, ["dodge"], 2.6), "dodge")).toBe(3);
  });

  test("who goes on asking still rolls again after a while", () => {
    const lived = insist(placePlayer(PLACES.ranch), ["dodge"], 10);

    expect(countStarts(lived, "dodge")).toBeGreaterThan(4);
    expect(countStarts(lived, "dodge")).toBeLessThan(9); // without a cost they would be 13
  });

  test("it comes back only after a moment without spending", () => {
    const spent = { ...placePlayer(PLACES.ranch), stamina: 10, windedSteps: 0 };
    const [rolled] = insist({ ...spent, stamina: 50 }, ["dodge"], 0.02);

    expect(rolled?.stamina).toBe(50 - STAMINA_COSTS.dodge);
    expect(rolled?.windedSteps).toBeGreaterThan(0);
    expect(insist(spent, [], 1).at(-1)?.stamina).toBeCloseTo(10 + STAMINA.perSecond);
    expect(insist(spent, [], 60).at(-1)?.stamina).toBe(FULL_STAMINA);
  });

  test.each(
    HEROES.flatMap((hero) =>
      (["whirlwind", "dash", "parry"] as const).map((want) => ({ hero, want })),
    ),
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

  test("a trip does not give it back", () => {
    const match = createMatch();

    match.join("ana", "ranch", "swordswoman");
    match.command("ana", { ...STANDING, wants: ["dodge"] });
    match.step();
    match.travel("ana", "bandstand");

    expect(match.findPlayer("ana")?.stamina).toBe(FULL_STAMINA - STAMINA_COSTS.dodge);
  });
});
