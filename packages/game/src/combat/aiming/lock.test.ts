import { describe, expect, test } from "bun:test";

import { type GroundPoint, headingTo, metersBetween, pointAhead } from "../../geometry/shapes";
import { type Command, STANDING } from "../../players/command";
import type { HeroKind } from "../../players/hero";
import { placePlayer, type Player } from "../../players/player";
import { stepPlayer } from "../../players/step-player";
import type { Foe } from "../foe";
import { reachOfSkill } from "./skill-reach";

const HERE: GroundPoint = { x: 0, z: -38 };

function foeAt(id: string, heading: number, meters: number): Foe {
  return { id, radius: 0.4, ...pointAhead(HERE, heading, meters) };
}

const LOCKED = foeAt("locked", 1.5, 3);
const CLOSER = foeAt("closer", 0, 1.2);
const ON_LOCKED: Command = { ...STANDING, lockedOn: "locked" };

function heroOf(hero: HeroKind): Player {
  return { ...placePlayer(HERE), hero, power: 1000 };
}

/** To where somebody looks right after asking for something. */
function headingAfter(player: Player, command: Command, foes: readonly Foe[]): number {
  return stepPlayer(player, command, foes).heading;
}

describe.each(["swordswoman", "iceArcher"] as const)("the locked aim of the %s", (hero) => {
  test.each(["swing", "whirlwind", "dash", "skySword", "parry"] as const)(
    "sends the %s to who is locked, and not to who is closer or under the pointer",
    (want) => {
      const command = { ...ON_LOCKED, target: CLOSER, wants: [want] };

      expect(headingAfter(heroOf(hero), command, [CLOSER, LOCKED])).toBeCloseTo(
        headingTo(HERE, LOCKED),
      );
    },
  );

  test("keeps to who is too far for the attack, instead of turning to who is close", () => {
    const far = foeAt("locked", 1.5, 16);
    const command: Command = { ...ON_LOCKED, wants: ["swing"] };

    expect(headingAfter(heroOf(hero), command, [CLOSER, far])).toBeCloseTo(headingTo(HERE, far));
  });

  test("goes back to the pointer when who was locked is not there anymore", () => {
    const command: Command = { ...ON_LOCKED, target: CLOSER, wants: ["swing"] };

    expect(headingAfter(heroOf(hero), command, [CLOSER])).toBeCloseTo(headingTo(HERE, CLOSER));
  });
});

test("the attack goes to where who is locked is now, and not to where the page saw them", () => {
  const command: Command = {
    ...ON_LOCKED,
    target: pointAhead(HERE, -1, 3),
    wants: ["swing"],
  };

  expect(headingAfter(heroOf("swordswoman"), command, [CLOSER, LOCKED])).toBeCloseTo(
    headingTo(HERE, LOCKED),
  );
});

describe("the dash with a locked aim", () => {
  const away = pointAhead({ x: 0, z: 0 }, 1.5 + Math.PI, 1);

  test("leaves the fight when the person walks away", () => {
    const command: Command = { ...ON_LOCKED, walk: away, wants: ["dash"] };

    expect(headingAfter(heroOf("swordswoman"), command, [LOCKED])).toBeCloseTo(
      Math.atan2(away.x, away.z),
    );
  });

  test("does not turn to somebody else on the way out", () => {
    const other = foeAt("other", 1.5 + Math.PI + 0.5, 3);
    const command: Command = { ...ON_LOCKED, walk: away, wants: ["dash"] };

    expect(headingAfter(heroOf("swordswoman"), command, [LOCKED, other])).toBeCloseTo(
      Math.atan2(away.x, away.z),
    );
  });
});

test("who walks around still looks to where they walk, until they attack", () => {
  const command: Command = { ...ON_LOCKED, walk: { x: 0, z: 1 } };

  expect(headingAfter(heroOf("swordswoman"), command, [LOCKED])).toBeCloseTo(0);
});

test("what the page shows before a skill also follows who is locked", () => {
  const command: Command = { ...ON_LOCKED, target: CLOSER };
  const { to } = reachOfSkill(heroOf("swordswoman"), "skySword", command, [CLOSER, LOCKED]);

  expect(metersBetween(to, LOCKED)).toBeCloseTo(0);
});
