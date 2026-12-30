import { describe, expect, test } from "bun:test";

import { type GroundPoint, headingTo, pointAhead } from "../../geometry/shapes";
import { type Command, STANDING } from "../../players/command";
import { placePlayer } from "../../players/player";
import { stepPlayer } from "../../players/step-player";
import { stepsIn } from "../../time";
import type { Foe } from "../foe";
import { SWINGS } from "../skills";
import { landStrike } from "../strikes";
import { aimDash, aimPlace, aimShot, aimSkill, aimSwing, canAttackReach } from "./aim";

const HERE: GroundPoint = { x: 0, z: -38 };

function foeAt(meters: number): Foe {
  return { id: "foe", radius: 0.4, ...pointAhead(HERE, 0, meters) };
}

/** Swings once at the foe, and tells if the blade got there. */
function swingHits(foe: Foe): boolean {
  const command = { ...STANDING, target: foe };
  let player = stepPlayer(placePlayer(HERE), { ...command, wants: ["swing"] }, [foe]);
  let hits = 0;

  for (let step = 0; step < stepsIn(SWINGS[0].seconds); step += 1) {
    hits += landStrike(player, [foe], 0)?.hits.length ?? 0;
    player = stepPlayer(player, command, [foe]);
  }

  return hits > 0;
}

test.each([0.9, 2, 3, 3.7, 3.9, 5, 9])(
  "says that a swing reaches a foe %d m away only when it really does",
  (meters) => {
    const foe = foeAt(meters);

    expect(canAttackReach(placePlayer(HERE), foe)).toBe(swingHits(foe));
  },
);

test("a swing reaches who is near and not who is far", () => {
  expect(canAttackReach(placePlayer(HERE), foeAt(2))).toBe(true);
  expect(canAttackReach(placePlayer(HERE), foeAt(9))).toBe(false);
});

describe("who is pointed at comes before who is closer", () => {
  const pointed: Foe = { id: "pointed", radius: 0.4, ...pointAhead(HERE, 0, 3) };

  test("for a swing", () => {
    const closer: Foe = { id: "closer", radius: 0.4, ...pointAhead(HERE, 1, 1.5) };
    const command = { ...STANDING, target: pointed };

    expect(aimSwing(placePlayer(HERE), command, [closer, pointed]).heading).toBeCloseTo(0);
  });

  test("for a shot that would pass beside the closer one", () => {
    const far: Foe = { ...pointed, ...pointAhead(HERE, 0, 10) };
    const closer: Foe = { id: "closer", radius: 0.4, ...pointAhead(HERE, 0.13, 8) };
    const command = { ...STANDING, target: far };

    expect(aimShot(placePlayer(HERE), command, [closer, far])).toBeCloseTo(0);
  });

  test("but not when the attack does not get there", () => {
    const far: Foe = { ...pointed, ...pointAhead(HERE, 0, 6) };
    const closer: Foe = { id: "closer", radius: 0.4, ...pointAhead(HERE, 0.5, 1.5) };
    const command = { ...STANDING, target: far };

    expect(aimSwing(placePlayer(HERE), command, [closer, far]).heading).toBeCloseTo(0.5);
  });
});

describe("who walks away from a foe and points with nothing", () => {
  const behind: Foe = { id: "behind", radius: 0.4, ...pointAhead(HERE, Math.PI, 5) };
  const ahead: Foe = { id: "ahead", radius: 0.4, ...pointAhead(HERE, 0, 7) };
  const leaving: Command = { ...STANDING, walk: { x: 0, z: 1 } };

  test("sends the skills to the foe", () => {
    expect(Math.abs(aimSkill(placePlayer(HERE), leaving, [behind]))).toBeCloseTo(Math.PI);

    const place = aimPlace(placePlayer(HERE), leaving, [behind], 10);

    expect(Math.hypot(place.x - behind.x, place.z - behind.z)).toBeCloseTo(0);
  });

  test("still chooses first who is on the way", () => {
    expect(aimSkill(placePlayer(HERE), leaving, [behind, ahead])).toBeCloseTo(0);
  });

  test("dashes to where they walk, and not back to the foe", () => {
    expect(aimDash(placePlayer(HERE), leaving, [behind])).toBeCloseTo(0);
    expect(aimDash(placePlayer(HERE), leaving, [behind, ahead])).toBeCloseTo(
      headingTo(HERE, ahead),
    );
  });
});
