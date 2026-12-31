import { describe, expect, test } from "bun:test";

import { DODGE, SKY_SWORD } from "../../combat/skills";
import { PLACES } from "../../map/places";
import { stepsIn } from "../../time";
import { type Command, STANDING } from "../command";
import { HEROES, type HeroKind } from "../hero";
import { FULL_HEALTH, placePlayer, type Player } from "../player";
import { stepPlayer } from "../step-player";
import { canRise, FALL, hurtPlayer, isFallen, RECOVERY, SAFE_SECONDS_AFTER_BLOW } from "./health";

const FIELD = PLACES.crossroads;
const HALF = FULL_HEALTH * RECOVERY.field.upToShare;

function live(player: Player, seconds: number, command: Command = STANDING): Player {
  return Array.from({ length: stepsIn(seconds) }).reduce<Player>(
    (before) => stepPlayer(before, command, []),
    player,
  );
}

/** Somebody who just took this much damage, far from the ranch. */
function wounded(damage: number): Player {
  return hurtPlayer(placePlayer(FIELD), damage);
}

describe("a blow", () => {
  test("takes its damage from the health, which starts full", () => {
    expect(placePlayer(FIELD).health).toBe(FULL_HEALTH);
    expect(wounded(12).health).toBe(FULL_HEALTH - 12);
  });

  test("protects from the next one for a moment", () => {
    const once = wounded(12);
    const early = live(once, SAFE_SECONDS_AFTER_BLOW - 0.1);
    const late = live(once, SAFE_SECONDS_AFTER_BLOW);

    expect(hurtPlayer(early, 12)).toBe(early);
    expect(hurtPlayer(late, 12).health).toBe(FULL_HEALTH - 24);
  });

  test("hurts who is rolling too: a roll only takes them away", () => {
    const rolling = live(placePlayer(FIELD), DODGE.seconds / 2, { ...STANDING, wants: ["dodge"] });

    expect(rolling.action.kind).toBe("dodge");
    expect(hurtPlayer(rolling, 50).health).toBe(FULL_HEALTH - 50);
  });

  test("leaves somebody standing with 1 of health, and makes them fall with 0", () => {
    expect(isFallen(wounded(FULL_HEALTH - 1))).toBe(false);
    expect(isFallen(wounded(FULL_HEALTH))).toBe(true);
  });

  test("stronger than the health does not take it below 0", () => {
    expect(wounded(FULL_HEALTH * 3).health).toBe(0);
  });
});

describe("the health that comes back", () => {
  test("waits after a blow", () => {
    const before = live(wounded(80), RECOVERY.waitSeconds - 0.1);
    const after = live(before, 0.3);

    expect(before.health).toBe(FULL_HEALTH - 80);
    expect(after.health).toBeGreaterThan(FULL_HEALTH - 80);
  });

  test("starts to wait again with another blow", () => {
    const again = hurtPlayer(live(wounded(80), RECOVERY.waitSeconds - 1), 5);

    expect(live(again, RECOVERY.waitSeconds - 0.1).health).toBe(FULL_HEALTH - 85);
  });

  test("stops at half, far from the ranch", () => {
    expect(live(wounded(80), 30).health).toBe(HALF);
  });

  test("does not change by itself over half, far from the ranch", () => {
    expect(live(wounded(20), 30).health).toBe(FULL_HEALTH - 20);
  });

  test("gets full at the ranch, and never more than that", () => {
    const atRanch = hurtPlayer(placePlayer(PLACES.ranch), 80);

    expect(live(atRanch, RECOVERY.waitSeconds - 0.1).health).toBe(FULL_HEALTH - 80);
    expect(live(atRanch, 30).health).toBe(FULL_HEALTH);
  });

  test("never lifts who fell, not even at the ranch", () => {
    const fallen = live(hurtPlayer(placePlayer(PLACES.ranch), FULL_HEALTH), 30);

    expect(fallen.health).toBe(0);
    expect(isFallen(fallen)).toBe(true);
  });
});

describe("who fell", () => {
  test("stays there, whatever they ask for", () => {
    const fallen = { ...wounded(FULL_HEALTH), power: SKY_SWORD.damageToFill };
    const after = live(fallen, 2, {
      walk: { x: 1, z: 0 },
      isSprinting: true,
      isHolding: false,
      target: PLACES.ranch,
      lockedOn: null,
      wants: ["swing", "dodge", "whirlwind", "dash", "skySword", "parry"],
    });

    expect({ x: after.x, z: after.z }).toEqual(FIELD);
    expect(isFallen(after)).toBe(true);
    expect(after.power).toBe(SKY_SWORD.damageToFill);
  });

  test("takes no other blow", () => {
    const fallen = live(wounded(FULL_HEALTH), 3);

    expect(hurtPlayer(fallen, 12)).toBe(fallen);
  });

  test("may rise only after reaching the ground", () => {
    const fallen = wounded(FULL_HEALTH);

    expect(canRise(placePlayer(FIELD))).toBe(false);
    expect(canRise(live(fallen, FALL.seconds - 0.1))).toBe(false);
    expect(canRise(live(fallen, FALL.seconds))).toBe(true);
  });
});

test("the mage has less health than the others, and loses the same with each rebirth", () => {
  const healthOf = (hero: HeroKind, rebirths: number): number =>
    placePlayer(FIELD, { hero, rebirths }).health;

  expect(HEROES.map((hero) => healthOf(hero, 0))).toEqual([100, 100, 100, 75, 80, 100]);
  expect([1, 2, 3].map((rebirths) => healthOf("eclipseMage", rebirths))).toEqual([65, 55, 45]);
});
