import { describe, expect, test } from "bun:test";

import { createAttemptLimit, createMessageLimit, createPace } from "./pace";

/** A clock that only moves when the test says. */
function createClock(): { read: () => number; move: (milliseconds: number) => void } {
  let now = 5000;

  return {
    read: () => now,
    move(milliseconds) {
      now += milliseconds;
    },
  };
}

describe("the pace of the matches", () => {
  test("is 60 steps per second, even when the timer wakes up at odd moments", () => {
    const clock = createClock();
    const readDue = createPace(clock.read);
    let steps = 0;

    for (let turn = 0; turn < 1000; turn += 1) {
      clock.move((turn % 3) * 10); // 0, 10 and 20
      steps += readDue();
    }

    expect(steps).toBeCloseTo(10 * 60, -1);
  });

  test("does not run to catch up after the machine slept", () => {
    const clock = createClock();
    const readDue = createPace(clock.read);

    clock.move(3_600_000);

    expect(readDue()).toBe(12);
    expect(readDue()).toBe(0);
  });
});

describe("the limit of messages", () => {
  test("lets a burst go, and then only the allowed pace", () => {
    const clock = createClock();
    const isAllowed = createMessageLimit({ perSecond: 10, atOnce: 3 }, clock.read);
    const send = (count: number): boolean[] => Array.from({ length: count }, isAllowed);

    expect(send(4)).toEqual([true, true, true, false]);

    clock.move(100);

    expect(send(2)).toEqual([true, false]);

    clock.move(60_000);

    expect(send(4)).toEqual([true, true, true, false]);
  });
});

test("the limit of attempts counts each person apart, and everybody starts again later", () => {
  const clock = createClock();
  const mayTry = createAttemptLimit({ most: 2, milliseconds: 1000 }, clock.read);

  expect(["ana", "ana", "ana", "bia"].map(mayTry)).toEqual([true, true, false, true]);

  clock.move(999);

  expect(mayTry("ana")).toBe(false);

  clock.move(1);

  expect(mayTry("ana")).toBe(true);
});
