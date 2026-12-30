import { describe, expect, test } from "bun:test";

import { type GroundPoint, pointAhead } from "../../geometry/shapes";
import { HOUSE } from "../../map/landmarks";
import { stepsIn } from "../../time";
import type { Foe } from "../foe";
import type { Strike } from "../strikes";
import { type ArrowRain, landArrowRain, RAINS, stepArrowRain } from "./arrow-rain";
import { type ArrowKind, ARROWS, type FlyingArrow, shootArrow, stepArrow } from "./arrows";

const HERE: GroundPoint = { x: 0, z: -38 };

function foeAt(id: string, meters: number, aside = 0): Foe {
  const { x, z } = pointAhead(HERE, 0, meters);

  return { id, radius: 0.4, x: x + aside, z };
}

/** Lets an arrow fly until its end. */
function fly(kind: ArrowKind, from: GroundPoint, foes: readonly Foe[]): Strike[] {
  const strikes: Strike[] = [];
  let arrow: FlyingArrow | null = shootArrow("arrow-1", "ana", { kind, heading: 0 }, from);

  for (let step = 0; arrow !== null; step += 1) {
    if (step > stepsIn(2)) {
      throw new Error("The arrow never stops.");
    }

    const next = stepArrow(arrow, foes);

    ({ arrow } = next);

    if (next.strike !== null) {
      strikes.push(next.strike);
    }
  }

  return strikes;
}

function hitsOf(strikes: readonly Strike[]): string[] {
  return strikes.flatMap(({ hits }) => hits.map(({ foe }) => foe.id));
}

describe("an arrow", () => {
  test("stops at the first one on its way, wherever they are in the list", () => {
    expect(hitsOf(fly("arrow", HERE, [foeAt("far", 6), foeAt("near", 4)]))).toEqual(["near"]);
  });

  test("hits who is touching the bow", () => {
    expect(hitsOf(fly("arrow", HERE, [foeAt("near", 0.6)]))).toEqual(["near"]);
  });

  test.each(["strongArrow", "leapArrow", "sunArrow"] as const)(
    "of the kind %s goes through everybody, and hurts each one once",
    (kind) => {
      const strikes = fly(kind, HERE, [foeAt("far", 6), foeAt("near", 4)]);

      expect(hitsOf(strikes)).toEqual(["near", "far"]);
      expect(strikes.flatMap(({ hits }) => hits.map(({ damage }) => damage))).toEqual([
        ARROWS[kind].damage,
        ARROWS[kind].damage,
      ]);
    },
  );

  test("passes beside who is out of its width", () => {
    const { halfWidth } = ARROWS.arrow;

    expect(hitsOf(fly("arrow", HERE, [foeAt("in", 4, 0.4 + halfWidth - 0.01)]))).toEqual(["in"]);
    expect(hitsOf(fly("arrow", HERE, [foeAt("out", 4, 0.4 + halfWidth + 0.01)]))).toEqual([]);
  });

  test("ends before who is too far", () => {
    const { meters } = ARROWS.arrow;

    expect(hitsOf(fly("arrow", HERE, [foeAt("far", meters + 2)]))).toEqual([]);
  });

  test("stops at a wall, and tells it without hurting who is behind", () => {
    const north = { x: HOUSE.x, z: HOUSE.z - 7 };
    const behind = { id: "behind", radius: 0.4, x: HOUSE.x, z: HOUSE.z + 2 };
    const strikes = fly("strongArrow", north, [behind]);

    expect(hitsOf(strikes)).toEqual([]);
    expect(strikes).toHaveLength(1);
  });
});

test("the rain hurts who is under it, at a steady pace, and then ends", () => {
  const foes = [foeAt("in", RAINS.arrowRain.reach), foeAt("out", RAINS.arrowRain.reach + 0.5)];
  const strikes: (Strike | null)[] = [];
  let rain: ArrowRain | null = {
    id: "rain-1",
    owner: "ana",
    kind: "arrowRain",
    ...HERE,
    steps: 0,
  };
  let steps = 0;

  while (rain !== null) {
    strikes.push(landArrowRain(rain, foes));
    rain = stepArrowRain(rain);
    steps += 1;
  }

  const hits = strikes.filter((strike) => strike !== null);

  expect(hitsOf(hits)).toEqual(Array.from({ length: 6 }, () => "in"));
  expect(steps).toBe(stepsIn(RAINS.arrowRain.seconds));
});
