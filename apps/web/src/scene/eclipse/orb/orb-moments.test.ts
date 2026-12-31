import { describe, expect, test } from "bun:test";

import { DART, TOTAL_ECLIPSE } from "@nelcota/game";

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

  test("shines more in the third dart than in the first ones, and most in the ultimate", () => {
    const ultimate = orbMomentAt({
      action: { kind: "totalEclipse", steps: 0 },
      actionSeconds: TOTAL_ECLIPSE.firesAt,
    });

    expect(dartAt(2, 0).strength).toBeGreaterThan(dartAt(0, 0).strength);
    expect(ultimate.strength).toBeGreaterThan(dartAt(2, 0).strength);
  });
});
