import { expect, spyOn, test } from "bun:test";

import { Group } from "three";

import { Scenery } from "./scenery";

const FIRST = { phase: 3, restSeconds: null } as const;
const REST = { phase: 3, restSeconds: 0 } as const;
const BEACH = { phase: 4, restSeconds: null } as const;

function open() {
  const meadow = new Group();
  const beach = new Group();
  const made: string[] = [];
  const scenery = new Scenery(meadow, {
    beach: () => {
      made.push("beach");

      return Promise.resolve(beach);
    },
    backlands: () => Promise.reject(new Error("The file did not arrive.")),
    heart: () => Promise.resolve(new Group()),
  });

  return { scenery, meadow, beach, made };
}

const prepare = (): Promise<void> => Promise.resolve();

test("the next land is made once, while everybody rests, and waits without being seen", async () => {
  const { scenery, meadow, beach, made } = open();

  scenery.show(FIRST, prepare);
  expect(made).toEqual([]);

  scenery.show(REST, prepare);
  scenery.show(REST, prepare);
  await Bun.sleep(0);
  scenery.show(REST, prepare);

  expect(made).toEqual(["beach"]);
  expect(scenery.object.children).toEqual([meadow, beach]);
  expect([meadow.visible, beach.visible]).toEqual([true, false]);
});

test("only the land of the phase is seen, also for who enters in the middle of the match", async () => {
  const { scenery, meadow, beach } = open();

  scenery.show(BEACH, prepare);
  await Bun.sleep(0);
  scenery.show(BEACH, prepare);
  expect([meadow.visible, beach.visible]).toEqual([false, true]);

  scenery.show(FIRST, prepare);
  expect([meadow.visible, beach.visible]).toEqual([true, false]);
});

test("a land that fails tells why, and the match goes on without it", async () => {
  const told = spyOn(console, "error").mockImplementation(() => {});
  const { scenery, meadow } = open();

  scenery.show({ phase: 5, restSeconds: null }, prepare);
  await Bun.sleep(0);

  expect(told).toHaveBeenCalledTimes(1);
  expect(scenery.object.children).toEqual([meadow]);
  told.mockRestore();
});
