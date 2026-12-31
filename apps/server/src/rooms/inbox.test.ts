import { describe, expect, test } from "bun:test";

import { type Command, STANDING, stepsIn } from "@nelcota/game";

import { Inbox } from "./inbox";

/** A command that is easy to recognize: it walks this much to the east. */
function walk(x: number, ...wants: Command["wants"]): Command {
  return { ...STANDING, walk: { x, z: 0 }, wants };
}

function takeMany(inbox: Inbox, count: number): Command[] {
  return Array.from({ length: count }, () => inbox.take());
}

test("repeated presses between steps occupy one slot per move", () => {
  const inbox = new Inbox();

  inbox.add(
    Array.from({ length: 200 }, () => walk(1, "swing", "swing", "drink")),
    1,
  );

  expect(inbox.take().wants).toEqual(["swing", "drink"]);
});

describe("the commands of one person", () => {
  test("are done one for each step, in order", () => {
    const inbox = new Inbox();

    inbox.add([walk(0.1), walk(0.2, "dodge")], 1);

    expect(takeMany(inbox, 2)).toEqual([walk(0.1), walk(0.2, "dodge")]);
    expect(inbox).toMatchObject({ done: 2, early: 0 });
  });

  test("who holds the sprint goes on sprinting while the next command is late", () => {
    const inbox = new Inbox();
    const sprint: Command = { ...walk(1), isSprinting: true };

    inbox.add([sprint], 1);

    expect(takeMany(inbox, 2)).toEqual([sprint, sprint]);
  });

  test("before the first one, the person stands and nothing is late", () => {
    const inbox = new Inbox();

    expect(takeMany(inbox, 100).at(-1)).toEqual(STANDING);
    expect(inbox).toMatchObject({ done: 0, early: 0 });
  });

  test("a late one was already guessed: it gives no other step, but what it asks for counts", () => {
    const inbox = new Inbox();

    inbox.add([walk(0.1)], 1);

    expect(takeMany(inbox, 3)).toEqual([walk(0.1), walk(0.1), walk(0.1)]);
    expect(inbox).toMatchObject({ done: 1, early: 2 });

    inbox.add([walk(0.2, "swing"), walk(0.3), walk(0.4)], 1);

    expect(inbox).toMatchObject({ done: 3, early: 0 });
    expect(inbox.take()).toEqual(walk(0.4, "swing"));
  });

  test("asking for more steps than the time that passed gives no speed", () => {
    const inbox = new Inbox();

    inbox.add(
      Array.from({ length: 500 }, () => walk(1)),
      1,
    );

    expect(inbox.done).toBe(494);

    takeMany(inbox, 6);

    expect(inbox.done).toBe(500);
  });

  test("who says nothing for a while stops, and starts again at once", () => {
    const inbox = new Inbox();

    inbox.add([walk(1)], 1);

    const steps = takeMany(inbox, stepsIn(0.25) + 2);

    expect(steps.at(-2)).toEqual(walk(1));
    expect(steps.at(-1)).toEqual(STANDING);

    inbox.add([walk(0.5)], 1);

    expect(inbox.take()).toEqual(walk(0.5));
    expect(inbox).toMatchObject({ done: 2, early: 0 });
  });

  test("after a short pause of the page, its commands do not stay late forever", () => {
    const inbox = new Inbox();

    inbox.add([walk(1)], 1);
    takeMany(inbox, 10);

    for (let step = 0; step < stepsIn(1.1); step += 1) {
      inbox.add([walk(1)], 1);
      inbox.take();
    }

    expect(inbox.early).toBe(0);
  });
});

test("commands say which step of the match the page was drawing, and a guessed one keeps the last", () => {
  const inbox = new Inbox();

  expect(inbox.seen).toBeNull();

  inbox.add([walk(0.1)], 40);
  inbox.add([walk(0.2)], 43);
  inbox.take();
  expect(inbox.seen).toBe(40);
  inbox.take();
  inbox.take();
  expect(inbox.seen).toBe(43);
});
