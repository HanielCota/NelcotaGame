import { describe, expect, test } from "bun:test";

import { metersBetween } from "../../geometry/shapes";
import { stepsIn } from "../../time";
import { enemyOf, HERE, hold, playerOf, press, run } from "../eclipse/test-mage";
import { MARK_JUMP, STORM_RETURN, THUNDER_TOP } from "./storm-skills";
import { damages, marked, meetRaizen, SOUTH, stormOf, stuckAt, tough } from "./test-raizen";

const NEAR = { x: HERE.x, z: HERE.z + 1.6 };
const SPOT = { x: HERE.x + 6, z: HERE.z };

describe("the four cuts", () => {
  test("hurt 10, 12, 15 and 25, and the last one marks", () => {
    const fight = meetRaizen([tough(1.6)]);
    const first = hold(fight, 0.8, { target: NEAR });

    expect(damages(first, "stormCut")).toEqual([10, 12, 15]);
    expect(stormOf(fight).marks).toEqual([]);

    expect(damages(hold(fight, 0.3, { target: NEAR }), "stormFinish")).toEqual([25]);
    expect(stormOf(fight).marks).toMatchObject([{ foe: "enemy-0" }]);
  });
});

describe("the top of thunder", () => {
  test.each([
    [0.1, 85],
    [1, 115],
    [2, 150],
  ])("held for %p seconds hurts %p", (seconds, damage) => {
    const fight = meetRaizen([tough(4)]);

    press(fight, "dash", seconds);

    const events = press(fight, "dash", 0.4, { target: SOUTH });

    expect([...damages(events, "thunderTop"), ...damages(events, "heavyTop")]).toEqual([damage]);
    expect(playerOf(fight).waits.dash).toBeGreaterThan(stepsIn(THUNDER_TOP.wait - 1));
  });

  test("takes him 5 meters ahead", () => {
    const fight = meetRaizen([]);

    press(fight, "dash", 0.1);
    press(fight, "dash", 0.6, { target: SOUTH });

    expect(metersBetween(HERE, playerOf(fight))).toBeCloseTo(THUNDER_TOP.meters, 0);
  });

  test("leaves by itself after 4 seconds", () => {
    const fight = meetRaizen([]);

    press(fight, "dash", THUNDER_TOP.longest - 0.1);
    expect(stormOf(fight).topSteps).not.toBeNull();

    run(fight, 0.3);
    expect(stormOf(fight).topSteps).toBeNull();
  });

  test("turns while he throws and jumps, and hurts half more right after the jump", () => {
    const foe = tough(8);
    const fight = meetRaizen([foe], { storm: marked(foe) });

    press(fight, "dash", 2);
    press(fight, "parry", 0.2, { target: foe });
    expect(stormOf(fight).topSteps).not.toBeNull();

    expect(damages(press(fight, "dash", 0.4, { target: foe }), "heavyTop")).toEqual([225]);
  });
});

describe("the jump to a mark", () => {
  test("goes behind who carries it, and hurts 35", () => {
    const foe = tough(10);
    const fight = meetRaizen([foe], { storm: marked(foe) });
    const events = press(fight, "parry", 0.2, { target: foe });

    expect(damages(events, "markJump")).toEqual([MARK_JUMP.damage]);
    expect(playerOf(fight).z).toBeGreaterThan(enemyOf(fight).z);
    expect(stormOf(fight).marks).toHaveLength(1);
  });

  test("goes to the one closest to the aim, and takes the dagger from the ground", () => {
    const marks = [stuckAt(1, SPOT.x, SPOT.z), stuckAt(2, HERE.x - 6, HERE.z)];
    const fight = meetRaizen([], { storm: { marks, nextMark: 3 } });

    press(fight, "parry", 0.2, { target: { x: SPOT.x + 1, z: SPOT.z } });

    expect(metersBetween(playerOf(fight), SPOT)).toBeLessThan(0.3);
    expect(stormOf(fight).marks.map(({ id }) => id)).toEqual([2]);
  });

  test("follows a dagger that still flies", () => {
    const fight = meetRaizen([]);
    const target = { x: HERE.x, z: HERE.z + 24 };

    press(fight, "whirlwind", 0.2, { target });
    expect(stormOf(fight).marks[0]?.metersLeft).toBeGreaterThan(10);

    press(fight, "parry", 0.2, { target });
    expect(metersBetween(HERE, playerOf(fight))).toBeGreaterThan(4);
    expect(stormOf(fight).marks).toEqual([]);
  });

  test("tires him, and does not start when he is tired", () => {
    const foe = tough(8);
    const rested = meetRaizen([foe], { stamina: 40, storm: marked(foe) });
    const tired = meetRaizen([foe], { stamina: 1, storm: marked(foe) });

    press(rested, "parry", 0.1, { target: foe });
    press(tired, "parry", 0.1, { target: foe });

    expect(playerOf(rested).stamina).toBeLessThan(40);
    expect(playerOf(tired).action.kind).toBe("free");
  });

  test("does nothing without a mark", () => {
    const fight = meetRaizen([]);

    press(fight, "parry", 0.2, { target: SPOT });

    expect(playerOf(fight)).toMatchObject({ ...HERE, action: { kind: "free" } });
  });
});

describe("the way back", () => {
  test("a roll soon after a jump returns him, and bursts where he was", () => {
    const foe = tough(10);
    const fight = meetRaizen([foe], { storm: marked(foe) });

    press(fight, "parry", 0.5, { target: foe });

    const events = press(fight, "dodge", 0.3);

    expect(damages(events, "stormReturn")).toEqual([STORM_RETURN.damage]);
    expect(metersBetween(HERE, playerOf(fight))).toBeLessThan(0.3);

    press(fight, "parry", 0.5, { target: foe });
    press(fight, "dodge", 0.1);
    expect(playerOf(fight).action.kind).toBe("dodge"); // the way back still waits
  });

  test("closes 3 seconds after the jump", () => {
    const fight = meetRaizen([], { storm: { marks: [stuckAt(1, SPOT.x, SPOT.z)] } });

    press(fight, "parry", STORM_RETURN.openFor + 0.1, { target: SPOT });
    press(fight, "dodge", 0.1);

    expect(playerOf(fight).action.kind).toBe("dodge");
  });
});

describe("the execution", () => {
  test("cuts everybody with a mark, 55 each, and bursts in the last one", () => {
    const [one, two, free] = [tough(6), tough(6, 7, "enemy-1"), tough(-7, -7, "enemy-2")];
    const fight = meetRaizen([one, two, free], { storm: marked(one, two) });
    const events = press(fight, "form", 0.8);

    expect(damages(events, "stormExecution")).toEqual([55, 55]);
    expect(damages(events, "stormBurst")).toEqual([60]);
    expect(enemyOf(fight, "enemy-2").health).toBe(9000);
    expect(playerOf(fight).waits.form).toBeGreaterThan(stepsIn(11));
  });

  test("needs somebody with a mark", () => {
    const fight = meetRaizen([tough(4)], { storm: { marks: [stuckAt(1, SPOT.x, SPOT.z)] } });

    press(fight, "form", 0.1);

    expect(playerOf(fight)).toMatchObject({ action: { kind: "free" }, waits: { form: 0 } });
  });
});

describe("the divine speed", () => {
  test("gives one charge for each jump, and all of them leave after 5 seconds", () => {
    const foe = tough(8);
    const fight = meetRaizen([foe], { storm: marked(foe) });

    for (const charges of [1, 2, 3]) {
      press(fight, "parry", 0.5, { target: foe });
      expect(stormOf(fight).speed.charges).toBe(charges);
    }

    run(fight, 5);
    expect(stormOf(fight).speed.charges).toBe(0);
  });

  test("hurts a quarter more with three, and the next cut three times more with five", () => {
    const speed = (charges: number) => ({ storm: { speed: { charges, steps: stepsIn(4) } } });
    const cut = (charges: number): number[] =>
      damages(
        press(meetRaizen([tough(1.6)], speed(charges)), "swing", 0.2, { target: NEAR }),
        "stormCut",
      );

    expect([cut(2), cut(3), cut(5)]).toEqual([[10], [13], [38]]);
  });

  test("the triple cut spends it", () => {
    const fight = meetRaizen([tough(1.6)], {
      storm: { speed: { charges: 5, steps: stepsIn(4) } },
    });

    press(fight, "swing", 0.2, { target: NEAR });

    expect(stormOf(fight).speed.charges).toBe(0);
  });

  test("the waits are shorter with four", () => {
    const fight = meetRaizen([], { storm: { speed: { charges: 4, steps: stepsIn(4) } } });

    press(fight, "dash", 0.1);
    press(fight, "dash", 0.05, { target: SOUTH });

    expect(playerOf(fight).waits.dash).toBeLessThan(stepsIn(THUNDER_TOP.wait * 0.7) + 1);
  });
});
