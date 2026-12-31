import { describe, expect, test } from "bun:test";

import { FULL_HEALTH } from "../../players/player";
import { stepsIn } from "../../time";
import { enemyOf, HERE, hold, playerOf, press, run } from "../eclipse/test-mage";
import { keep } from "../engraving/test-niri";
import { takeBlow } from "../received/take-blow";
import { isAscended } from "./storm-form";
import { MARK, MASSACRE } from "./storm-skills";
import {
  ascended,
  damages,
  FULL,
  marked,
  meetRaizen,
  SOUTH,
  stormOf,
  stuckAt,
  tough,
} from "./test-raizen";

const NEAR = { x: HERE.x, z: HERE.z + 1.6 };

describe("the supreme form", () => {
  test("opens with the power full, and lasts 20 seconds", () => {
    const fight = meetRaizen([], { ...FULL, storm: { daggers: 0, daggerSteps: 100 } });

    press(fight, "skySword", 1.2);
    expect(isAscended(playerOf(fight))).toBeTrue();
    expect(stormOf(fight).daggers).toBe(5);

    run(fight, 19);
    expect(isAscended(playerOf(fight))).toBeTrue();

    run(fight, 1);
    expect(isAscended(playerOf(fight))).toBeFalse();
    expect(playerOf(fight).power).toBe(0);
  });

  test("does not open before that", () => {
    const fight = meetRaizen([], { power: FULL.power - 1 });

    press(fight, "skySword", 1.2);

    expect(isAscended(playerOf(fight))).toBeFalse();
  });

  test("each cut comes with two golden ones, and gives back 15% as health", () => {
    const fight = meetRaizen([tough(1.6)], { ...ascended(), health: 40 });
    const events = keep(fight, 0.3, { wants: ["swing"], target: NEAR });

    expect(damages(events, "stormCut")).toEqual([14]);
    expect(damages(events, "goldenCut")).toEqual([5, 5]);
    expect(playerOf(fight).health).toBeCloseTo(40 + 23.8 * 0.15, 0);
  });

  test("throws seven daggers that spend no charge, up to ten marks", () => {
    const fight = meetRaizen([], ascended());

    press(fight, "whirlwind", 0.4, { target: SOUTH });
    expect(stormOf(fight)).toMatchObject({ daggers: 5 });
    expect(stormOf(fight).marks).toHaveLength(7);

    press(fight, "whirlwind", 0.4, { target: SOUTH });
    expect(stormOf(fight).marks).toHaveLength(MARK.mostAscended);
  });

  test("the great top hurts 350 with the form, 6 meters around", () => {
    const fight = meetRaizen([tough(9)], ascended());

    press(fight, "dash", 0.1);

    expect(damages(press(fight, "dash", 0.4, { target: SOUTH }), "greatTop")).toEqual([350]);
  });
});

describe("what he does in the supreme form", () => {
  test("a jump has no wait, and bursts where he lands, but not all the time", () => {
    const foe = tough(8);
    const fight = meetRaizen([foe], ascended({ ...marked(foe) }));
    const jumps = [0, 1].flatMap(() => press(fight, "parry", 0.2, { target: foe }));

    expect(damages(jumps, "absoluteJump")).toEqual([70]);
    expect(playerOf(fight).waits.parry).toBe(0);
  });

  test("the massacre cuts 12 times without any mark", () => {
    const fight = meetRaizen([tough(6), tough(6, 4, "enemy-1")], ascended());
    const events = press(fight, "form", 1.6);

    expect(damages(events, "massacre")).toHaveLength(MASSACRE.cuts);
  });

  test("takes 40% less damage", () => {
    const player = playerOf(meetRaizen([], ascended()));
    const blow = { foe: tough(1), damage: 20, ailment: null, thrownTo: null };

    expect(takeBlow("ana", player, blow, []).health).toBe(FULL_HEALTH - 12);
  });

  test("a roll makes every blow miss for 2 seconds, and who gave it takes one", () => {
    const foe = tough(3);
    const fight = meetRaizen([foe], ascended());

    press(fight, "dodge", 0.1);

    const blow = { foe: enemyOf(fight), damage: 20, ailment: null, thrownTo: null };
    const guarded = takeBlow("ana", { ...playerOf(fight), safeSteps: 0 }, blow, []);

    expect(guarded.health).toBe(FULL_HEALTH);

    fight.place("ana", guarded);
    expect(damages(run(fight, 0.1), "stormAnswer")).toEqual([56]);
    expect(
      takeBlow("ana", { ...guarded, storm: { ...stormOf(fight), guardSteps: 0 } }, blow, []),
    ).not.toMatchObject({ health: FULL_HEALTH });
  });
});

describe("the judgement", () => {
  test("cuts 20 times and bursts: 650 in all, and leaves the form", () => {
    const fight = meetRaizen([tough(6)], ascended());
    const events = press(fight, "skySword", 2.5, { target: SOUTH });

    expect(damages(events, "judgementCut")).toEqual(Array.from({ length: 20 }, () => 15));
    expect(damages(events, "judgement")).toEqual([350]);
    expect(enemyOf(fight).action).toMatchObject({ kind: "dizzy", seconds: 3 });
    expect(playerOf(fight)).toMatchObject({ power: 0 });
    expect(isAscended(playerOf(fight))).toBeFalse();
  });

  test("ends whole, even when the time of the form ends first", () => {
    const fight = meetRaizen([tough(6)], ascended({}, 0.5));

    expect(damages(press(fight, "skySword", 2.5, { target: SOUTH }), "judgement")).toEqual([350]);
  });

  test("spares who is more than 10 meters away", () => {
    const fight = meetRaizen([tough(6, 14)], ascended());

    press(fight, "skySword", 2.5, { target: SOUTH });

    expect(enemyOf(fight).health).toBe(9000);
  });
});

test("the marks that he left before the form are still his", () => {
  const fight = meetRaizen([], {
    ...FULL,
    storm: { marks: [stuckAt(1, HERE.x + 5, HERE.z)] },
  });

  press(fight, "skySword", 1.2);
  press(fight, "parry", 0.2, { target: { x: HERE.x + 5, z: HERE.z } });

  expect(playerOf(fight).x).toBeCloseTo(HERE.x + 5, 0);
  expect(stormOf(fight).speed.steps).toBeGreaterThan(stepsIn(4));
});

test("holding the attack goes on cutting", () => {
  const fight = meetRaizen([tough(1.6)]);

  expect(damages(hold(fight, 2.4, { target: NEAR }), "stormFinish")).toHaveLength(2);
});
