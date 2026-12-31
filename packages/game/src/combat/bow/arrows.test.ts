import { describe, expect, test } from "bun:test";

import { type GroundPoint, pointAhead } from "../../geometry/shapes";
import { HOUSE } from "../../map/landmarks";
import { stepsIn } from "../../time";
import type { Foe } from "../foe";
import type { Strike } from "../strikes";
import { type ArrowKind, ARROWS } from "./arrow-kinds";
import { type ArrowRain, ICE_RAIN, landArrowRain, stepArrowRain } from "./arrow-rain";
import { type FlyingArrow, shootArrow, stepArrow } from "./arrows";

const HERE: GroundPoint = { x: 0, z: -38 };

function foeAt(id: string, meters: number, aside = 0): Foe {
  const { x, z } = pointAhead(HERE, 0, meters);

  return { id, radius: 0.4, x: x + aside, z };
}

/** Lets an arrow fly until its end. */
function fly(kind: ArrowKind, from: GroundPoint, foes: readonly Foe[]): Strike[] {
  const strikes: Strike[] = [];
  let arrow: FlyingArrow | null = shootArrow(
    "arrow-1",
    "ana",
    { kind, heading: 0, prey: null },
    from,
  );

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
    expect(hitsOf(fly("iceArrow", HERE, [foeAt("far", 6), foeAt("near", 4)]))).toEqual(["near"]);
  });

  test("hits who is touching the bow", () => {
    expect(hitsOf(fly("iceArrow", HERE, [foeAt("near", 0.6)]))).toEqual(["near"]);
  });

  test.each(["strongIceArrow", "winterArrow"] as const)(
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
    const { halfWidth } = ARROWS.iceArrow;

    expect(hitsOf(fly("iceArrow", HERE, [foeAt("in", 4, 0.4 + halfWidth - 0.01)]))).toEqual(["in"]);
    expect(hitsOf(fly("iceArrow", HERE, [foeAt("out", 4, 0.4 + halfWidth + 0.01)]))).toEqual([]);
  });

  test("ends before who is too far", () => {
    const { meters } = ARROWS.iceArrow;

    expect(hitsOf(fly("iceArrow", HERE, [foeAt("far", meters + 2)]))).toEqual([]);
  });

  test("stops at a wall, and tells it without hurting who is behind", () => {
    const north = { x: HOUSE.x, z: HOUSE.z - 7 };
    const behind = { id: "behind", radius: 0.4, x: HOUSE.x, z: HOUSE.z + 2 };
    const strikes = fly("strongIceArrow", north, [behind]);

    expect(hitsOf(strikes)).toEqual([]);
    expect(strikes).toHaveLength(1);
  });
});

test("the rain hurts who is under it once, and its ice stays for a while", () => {
  const foes = [foeAt("in", ICE_RAIN.reach), foeAt("out", ICE_RAIN.reach + 0.5)];
  const strikes: (Strike | null)[] = [];
  let rain: ArrowRain | null = { id: "rain-1", owner: "ana", ...HERE, steps: 0 };

  while (rain !== null) {
    strikes.push(landArrowRain(rain, foes));
    rain = stepArrowRain(rain);
  }

  expect(hitsOf(strikes.filter((strike) => strike !== null))).toEqual(["in"]);
  expect(strikes.findIndex((strike) => strike !== null)).toBe(stepsIn(ICE_RAIN.fallsAt));
  expect(strikes).toHaveLength(stepsIn(ICE_RAIN.seconds));
});
