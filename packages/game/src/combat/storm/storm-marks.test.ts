import { describe, expect, test } from "bun:test";

import { metersBetween } from "../../geometry/shapes";
import { stepsIn } from "../../time";
import { enemyOf, foesOf, HERE, playerOf, press, run } from "../eclipse/test-mage";
import { keepMarks } from "./storm-marks";
import { MARK, MARKED_DAGGER } from "./storm-skills";
import { damages, marked, meetRaizen, SOUTH, stormOf, stuckAt, tough } from "./test-raizen";

const FAR = { x: HERE.x, z: HERE.z + 20 };

describe("the marked dagger", () => {
  test("hurts 25, and stays on who it hits", () => {
    const fight = meetRaizen([tough(6)]);
    const events = press(fight, "whirlwind", 0.6, { target: SOUTH });

    expect(damages(events, "markedDagger")).toEqual([25]);
    expect(stormOf(fight).marks).toMatchObject([{ foe: "enemy-0" }]);

    Object.assign(enemyOf(fight), { x: HERE.x + 3 });
    run(fight, 0.1);

    expect(stormOf(fight).marks[0]?.x).toBeCloseTo(enemyOf(fight).x, 1);
  });

  test("stops on the ground when it finds nobody, and leaves after 30 seconds", () => {
    const fight = meetRaizen([]);

    press(fight, "whirlwind", 1.2, { target: FAR });

    const { marks } = stormOf(fight);

    expect(marks).toMatchObject([{ foe: null, metersLeft: 0 }]);
    expect(marks.every((mark) => metersBetween(HERE, mark) > 5)).toBeTrue();

    run(fight, MARK.lasts - 1.4);
    expect(stormOf(fight).marks).toHaveLength(1);

    run(fight, 0.4);
    expect(stormOf(fight).marks).toEqual([]);
  });

  test("has five charges, and one more comes back every 3 seconds", () => {
    const fight = meetRaizen([]);

    for (let thrown = 0; thrown < MARKED_DAGGER.charges; thrown += 1) {
      press(fight, "whirlwind", 0.4, { target: FAR });
    }

    expect(stormOf(fight).daggers).toBe(0);
    expect(playerOf(fight).waits.whirlwind).toBeGreaterThan(0);

    const { nextMark } = stormOf(fight);

    press(fight, "whirlwind", 0.1, { target: FAR });
    expect(stormOf(fight).nextMark).toBe(nextMark);

    run(fight, 1.2);
    expect(stormOf(fight).daggers).toBe(1);

    run(fight, 12.1);
    expect(stormOf(fight).daggers).toBe(MARKED_DAGGER.charges);
  });

  test("a marked enemy that falls gives one back", () => {
    const weak = tough(6, 0, "enemy-0", { health: 20 });
    const fight = meetRaizen([weak], { storm: { ...marked(weak), daggers: 2, daggerSteps: 900 } });

    press(fight, "whirlwind", 0.5, { target: SOUTH });

    expect(stormOf(fight).daggers).toBe(2); // one left, and one came back
  });
});

test("nobody carries two marks, and the oldest ones leave first", () => {
  const daggers = Array.from({ length: MARK.most + 1 }, (_, id) => stuckAt(id, id, 0));
  const twice = marked(tough(4), tough(4)).marks;

  expect(keepMarks(daggers, MARK.most).map(({ id }) => id)).toEqual([1, 2, 3, 4, 5]);
  expect(keepMarks(twice, MARK.most).map(({ id }) => id)).toEqual([2]);
});

describe("the cage of three daggers", () => {
  const corners = [
    stuckAt(1, HERE.x - 4, HERE.z + 2),
    stuckAt(2, HERE.x + 4, HERE.z + 2),
    stuckAt(3, HERE.x, HERE.z + 9),
  ];

  test("closes by itself and hurts 12 twice in each second, only who is inside", () => {
    const fight = meetRaizen([tough(5), tough(5, 8, "enemy-1")], { storm: { marks: corners } });
    const events = run(fight, 1.9);

    expect(damages(events, "stormCage")).toEqual([12, 12, 12, 12]);
    expect(new Set(foesOf(events, "stormCage"))).toEqual(new Set(["enemy-0"]));

    run(fight, 4.2);
    expect(stormOf(fight).cage).toBeNull();

    run(fight, 3);
    expect(stormOf(fight).cage).toBeNull();

    run(fight, 1.2);
    expect(stormOf(fight).cage).not.toBeNull();
  });

  test("does not close with daggers in one line, or too far from each other", () => {
    const line = [1, 2, 3].map((id) => stuckAt(id, HERE.x + id * 3, HERE.z));
    const wide = [...corners.slice(0, 2), stuckAt(3, HERE.x, HERE.z + 16)];

    for (const marks of [line, wide]) {
      const fight = meetRaizen([], { storm: { marks } });

      run(fight, 0.1);
      expect(stormOf(fight).cage).toBeNull();
    }
  });
});

test("falling loses the marks and the speed", () => {
  const foe = tough(6);
  const fight = meetRaizen([foe], {
    storm: { ...marked(foe), topSteps: 10, speed: { charges: 3, steps: stepsIn(5) } },
  });

  Object.assign(playerOf(fight), { health: 0, action: { kind: "fallen", steps: 0 } });
  run(fight, 0.05);

  expect(stormOf(fight)).toMatchObject({ marks: [], topSteps: null, speed: { charges: 0 } });
});
