import { describe, expect, test } from "bun:test";

import { CONSTELLATION, DART, TOTAL_ECLIPSE } from "@nelcota/game";

import { orbMomentAt } from "./orb-moments";

const dartAt = (combo: 0 | 1 | 2, actionSeconds: number): ReturnType<typeof orbMomentAt> =>
  orbMomentAt({ action: { kind: "astralDart", steps: 0, combo }, actionSeconds });

describe("the black sun of the scepter", () => {
  test("is calm while she does nothing", () => {
    expect(orbMomentAt({ action: { kind: "free" }, actionSeconds: 3 })).toMatchObject({
      charge: 0,
      burst: 1,
    });
  });

  test("gathers energy until the dart leaves, and then lets it go", () => {
    const before = dartAt(0, DART.releasesAt * 0.9);
    const after = dartAt(0, DART.releasesAt + 0.05);

    expect(before.charge).toBeGreaterThan(0.3);
    expect(before.burst).toBe(1);
    expect(after.charge).toBe(0);
    expect(after.burst).toBeLessThan(0.5);
  });

  test("holds the energy until the last fire left, and shines again with each one", () => {
    const fireAt = (crystal: number): ReturnType<typeof orbMomentAt> =>
      orbMomentAt({
        action: { kind: "constellation", steps: 0, target: { x: 0, z: 0 } },
        actionSeconds: CONSTELLATION.startsAt + crystal * CONSTELLATION.secondsPerCrystal + 0.001,
      });

    expect([0, 1, 2, 3].map((crystal) => fireAt(crystal).charge)).toEqual([0.9, 0.9, 0.9, 0.9]);
    expect([0, 1, 2, 3, 4].every((crystal) => fireAt(crystal).burst < 0.1)).toBe(true);
    expect(fireAt(4).charge).toBe(0);
  });

  test("feeds the beam of the open hand until it ends", () => {
    const beamAt = (actionSeconds: number): number =>
      orbMomentAt({ action: { kind: "totalEclipse", steps: 0 }, actionSeconds }).charge;

    expect(beamAt(TOTAL_ECLIPSE.implodesAt - 0.1)).toBe(1);
    expect(beamAt(TOTAL_ECLIPSE.implodesAt + 0.1)).toBe(0);
  });

  test("shines more in the third dart than in the first ones, and most in the ultimate", () => {
    const ultimate = orbMomentAt({
      action: { kind: "totalEclipse", steps: 0 },
      actionSeconds: TOTAL_ECLIPSE.firesAt,
    });

    expect(dartAt(2, 0).strength).toBeGreaterThan(dartAt(0, 0).strength);
    expect(ultimate.strength).toBeGreaterThan(dartAt(2, 0).strength);
  });
});
