import { expect, test } from "bun:test";

import type { Object3D } from "three";

import { ImperialEffects } from "./imperial-effects";

const HERE = { x: 0, z: 0 };
const AWAY = { x: 0, z: 25 };
const FOE = { x: 0, z: 6 };

/** Everything that is seen now, and has a place of its own. */
function shownIn({ object }: ImperialEffects): Object3D[] {
  return object.children.flatMap(({ children }) => children.filter(({ visible }) => visible));
}

function settle(effects: ImperialEffects): void {
  effects.show(1 / 60);
}

test("the bars of light stay for as long as they hold somebody", () => {
  const effects = new ImperialEffects();

  settle(effects);
  expect(shownIn(effects)).toHaveLength(0);

  effects.land("lightPrison", { from: FOE, to: FOE });
  settle(effects);

  expect(shownIn(effects).map(({ position }) => position.z)).toEqual([FOE.z]);

  effects.show(2.9);
  expect(shownIn(effects)).toHaveLength(1);

  effects.show(1);
  expect(shownIn(effects)).toHaveLength(0);
});

test("the last cut opens its wave around the first one that it hits, and at its end when it hits nobody", () => {
  const effects = new ImperialEffects();
  const placesAfter = (): number[] => {
    settle(effects);

    return shownIn(effects)
      .map(({ position }) => position.z)
      .toSorted((one, other) => one - other);
  };

  effects.land("finalCut", { from: HERE, to: AWAY });
  effects.wound("finalCut", FOE);
  effects.wound("finalCut", { x: 0, z: 12 });
  expect(placesAfter()).toEqual([HERE.z, FOE.z]);

  effects.show(5);
  effects.land("finalCut", { from: HERE, to: AWAY });
  expect(placesAfter()).toEqual([HERE.z, AWAY.z]);
});
