import { describe, expect, test } from "bun:test";

import type { MatchEvent } from "../../match-event";
import { STANDING } from "../../players/command";
import { placePlayer, type Player } from "../../players/player";
import { afflictPlayer } from "../../players/vitals/ailments";
import { stepsIn } from "../../time";
import { enemyOf, HERE, playerOf, press, run } from "../eclipse/test-mage";
import { cashewAt } from "../engraving/test-niri";
import { takeBlow } from "../received/take-blow";
import { damageBy } from "../wounds/damage";
import { KATANA_FORM, type LeafForm, type LeafStage } from "./leaf-form";
import { richerWithPride } from "./leaf-guard";
import { meetCaetano, SOUTH } from "./test-caetano";

const FOE = { id: "enemy-0", radius: 0.5, ...SOUTH };
const BLOW = { foe: FOE, damage: 20, ailment: null, thrownTo: null };
const THROW = { ...BLOW, thrownTo: HERE };

function caetano(form: Partial<LeafForm>): Player {
  const player = placePlayer(HERE, { hero: "leafSwordsman" });

  return { ...player, form: { ...KATANA_FORM, ...form } };
}

function healthAfter(stage: LeafStage): number {
  return takeBlow("ana", caetano({ stage }), BLOW, []).health;
}

const never = (): number => 1;

describe("what a roll leaves behind", () => {
  test("with the katana it is a copy, and the enemies go after it", () => {
    const enemy = cashewAt(HERE.x + 3, HERE.z, { action: { kind: "chase", steps: 0 } });
    const fight = meetCaetano([enemy]);

    press(fight, "dodge", 1.2, { walk: { x: 0, z: 1 } });

    expect(playerOf(fight).form?.image).toMatchObject(HERE);
    expect(Math.abs(enemyOf(fight).z - HERE.z)).toBeLessThan(0.6);
    run(fight, 2);
    expect(playerOf(fight).form?.image).toBeNull();
  });

  test("with the leaves it is a wall of 200, which burns nobody", () => {
    const fight = meetCaetano([], { form: { stage: "leaves" } });

    press(fight, "dodge", 0.1);
    expect(playerOf(fight).barrier).toMatchObject({ owner: null, health: 200 });

    run(fight, 4);
    expect(playerOf(fight).barrier).toBeNull();
  });

  test("he may roll again before another one is ready", () => {
    const fight = meetCaetano([], { form: { stage: "leaves" } });

    press(fight, "dodge", 4.2);
    press(fight, "dodge", 0.1);

    expect(playerOf(fight)).toMatchObject({ action: { kind: "dodge" }, barrier: null });
  });

  test("in the garden nothing gets to him", () => {
    const events: MatchEvent[] = [];
    const guarded = caetano({ stage: "garden", guardSteps: 60 });

    expect(takeBlow("ana", guarded, BLOW, events).health).toBe(100);
    expect(events).toMatchObject([{ kind: "absorbed", health: 20 }]);
  });
});

describe("a blow that gets to him", () => {
  test("hurts less in the garden, and almost nothing with the last sword", () => {
    expect([healthAfter("katana"), healthAfter("garden"), healthAfter("emperor")]).toEqual([
      80, 86, 96,
    ]);
  });

  test("the garden stops one thing that flies in each second", () => {
    const first = takeBlow("ana", caetano({ stage: "garden" }), THROW, []);
    const second = takeBlow("ana", first, THROW, []);

    expect([first.health, second.health]).toEqual([100, 86]);
    expect(takeBlow("ana", caetano({}), THROW, []).health).toBe(80);
  });

  test("nothing controls who holds the last sword", () => {
    expect(afflictPlayer(caetano({ stage: "emperor" }), "rooted").ailment).toBeNull();
    expect(afflictPlayer(caetano({ stage: "garden" }), "rooted").ailment?.kind).toBe("rooted");
  });
});

describe("the pride", () => {
  const after = (seconds: number): Player => caetano({ calmSteps: stepsIn(seconds) });

  test("grows with the time without a wound", () => {
    expect(damageBy(after(2), "nobleCut", 100, never)).toBe(100);
    expect(damageBy(after(3), "nobleCut", 100, never)).toBeCloseTo(110);
    expect(damageBy(after(12), "nobleCut", 100, never)).toBeCloseTo(220);
    expect([richerWithPride(after(8), 10), richerWithPride(after(9), 10)]).toEqual([10, 13]);
  });

  test("his blades are faster after 6 seconds", () => {
    const fight = meetCaetano([], { form: { calmSteps: stepsIn(6) } });

    fight.wish("ana", { ...STANDING, wants: ["swing"] });
    fight.step();

    expect(playerOf(fight).action).toMatchObject({ kind: "nobleCut", isQuick: true });
  });

  test("only one blow is critical", () => {
    const near = cashewAt(HERE.x, HERE.z + 1.5, { action: { kind: "rest", steps: -999 } });
    const fight = meetCaetano([near], { form: { calmSteps: stepsIn(12) } });

    press(fight, "swing", 0.2, { target: near });

    expect(playerOf(fight).form?.calmSteps).toBeLessThan(stepsIn(9.5));
  });

  test("ends with the first wound, and not with a blow that the wall takes", () => {
    const wall = { owner: null, health: 200, steps: 60 };

    expect(takeBlow("ana", after(12), BLOW, []).form?.calmSteps).toBe(0);
    expect(takeBlow("ana", { ...after(12), barrier: wall }, BLOW, []).form?.calmSteps).toBe(720);
  });
});
