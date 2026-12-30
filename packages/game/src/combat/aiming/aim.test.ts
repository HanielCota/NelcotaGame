import { expect, test } from "bun:test";

import { type GroundPoint, pointAhead } from "../../geometry/shapes";
import { STANDING } from "../../players/command";
import { placePlayer } from "../../players/player";
import { stepPlayer } from "../../players/step-player";
import { stepsIn } from "../../time";
import type { Foe } from "../foe";
import { SWINGS } from "../skills";
import { landStrike } from "../strikes";
import { canAttackReach } from "./aim";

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
