import { expect, test } from "bun:test";

import { SKY_SWORD, SWINGS } from "../combat/skills";
import type { Enemy } from "../enemies/enemy";
import type { Fight } from "../fight";
import { metersBetween } from "../geometry/shapes";
import { STANDING } from "../players/command";
import { FULL_HEALTH, placePlayer } from "../players/player";
import { stepsIn } from "../time";
import {
  anaOf,
  before,
  damagesOf,
  having,
  HERE,
  meet,
  run,
  stand,
  SWING_STEPS,
} from "./blessed-fight-sample";
import { BLESSING_NUMBERS, type Gifts, NO_GIFTS } from "./blessings";

test("fury makes every blow stronger, and two of it even more", () => {
  const [usual = 0] = damagesOf(
    run(meet([stand("cashew", before())]), SWING_STEPS, ["swing"]),
    "swing",
  );
  const fight = meet([stand("cashew", before())], having("fury", "fury"));
  const [strong] = damagesOf(run(fight, SWING_STEPS, ["swing"]), "swing");

  expect(strong).toBeCloseTo(usual * (1 + (2 * BLESSING_NUMBERS.fury.percent) / 100));
});

test("luck doubles about its share of the blows", () => {
  const fight = meet([stand("cashew", before())], having("luck", "luck", "luck"));
  const events = Array.from({ length: 400 }, () => {
    fight.place("ana", { ...placePlayer(HERE, { gifts: having("luck", "luck", "luck") }) });

    return run(fight, SWING_STEPS, ["swing"]);
  }).flat();
  const damages = damagesOf(events, "swing");
  const share = damages.filter((damage) => damage > SWINGS[0].damage).length / damages.length;

  expect(share).toBeGreaterThan(0.17);
  expect(share).toBeLessThan(0.31);
});

test("embers burn who took a blow, again and again, and then go out", () => {
  const { damage, everySeconds, seconds } = BLESSING_NUMBERS.embers;
  const fight = meet([stand("goldCashew", before())], having("embers"));

  run(fight, SWING_STEPS, ["swing"]);

  const bites = damagesOf(run(fight, stepsIn(seconds * 3)), "ember");

  expect(bites).toEqual(Array.from({ length: seconds / everySeconds }, () => damage));
});

test("a fire goes out with who was burning", () => {
  const fight = meet([stand("cashew", before(), { health: 1 })], having("embers"));

  expect(damagesOf(run(fight, stepsIn(4), ["swing"]), "ember")).toEqual([]);
});

test("thunder falls on each sixth blow, also on who is around", () => {
  const { damage, everyBlows } = BLESSING_NUMBERS.thunder;
  const place = before();
  const beside = { x: place.x + 2.4, z: place.z + 1.6 };
  const fight = meet(
    [stand("stoneCashew", place), stand("cashew", beside, { id: "other" })],
    having("thunder"),
  );
  const blow = (): number[] => {
    fight.place("ana", { ...placePlayer(HERE, { gifts: having("thunder") }) });

    return damagesOf(run(fight, SWING_STEPS, ["swing"]), "thunder");
  };

  const early = Array.from({ length: everyBlows - 1 }, blow).flat();

  expect(metersBetween(HERE, beside)).toBeGreaterThan(3);
  expect(early).toEqual([]);
  expect(blow()).toEqual([damage, damage]);
  expect(blow()).toEqual([]);
});

test("sap heals who gives the last blow, never over the whole health", () => {
  const wounded = (health: number): Fight => {
    const fight = meet([stand("cashew", before(), { health: 1 })]);

    fight.place("ana", {
      ...placePlayer(HERE, { gifts: having("sap") }),
      health,
      breathlessSteps: 999,
    });
    run(fight, SWING_STEPS, ["swing"]);

    return fight;
  };

  expect(anaOf(wounded(50)).health).toBe(50 + BLESSING_NUMBERS.sap.health);
  expect(anaOf(wounded(FULL_HEALTH - 1)).health).toBe(FULL_HEALTH);
});

test("bark takes a share of each blow away", () => {
  const woundWith = (gifts: Gifts): number => {
    const boss: Enemy = {
      ...stand("stoneCashew", before()),
      action: { kind: "chase", steps: 0 },
    };
    const fight = meet([boss]);

    fight.place("ana", placePlayer(HERE, { gifts }));

    return Number(run(fight, stepsIn(20)).find((event) => event.kind === "hurt")?.damage);
  };

  const usual = woundWith(NO_GIFTS);

  expect(usual).toBeGreaterThan(0);
  expect(woundWith(having("bark", "bark"))).toBeCloseTo(
    usual * (1 - (2 * BLESSING_NUMBERS.bark.percent) / 100),
  );
});

test("breeze takes the feet farther", () => {
  const walked = (gifts: Gifts): number => {
    const fight = meet([], gifts);

    fight.wish("ana", { ...STANDING, walk: { x: 1, z: 0 } });
    Array.from({ length: stepsIn(1) }, () => fight.step());

    return metersBetween(HERE, anaOf(fight));
  };

  expect(walked(having("breeze")) / walked(NO_GIFTS)).toBeCloseTo(
    1 + BLESSING_NUMBERS.breeze.percent / 100,
    1,
  );
});

test("breath brings the stamina back sooner", () => {
  const restedWith = (gifts: Gifts): number => {
    const fight = meet([]);

    fight.place("ana", { ...placePlayer(HERE, { gifts }), stamina: 0 });
    run(fight, stepsIn(1));

    return anaOf(fight).stamina;
  };

  expect(restedWith(having("breath"))).toBeCloseTo(
    restedWith(NO_GIFTS) * (1 + BLESSING_NUMBERS.breath.percent / 100),
  );
});

test("haste shortens the wait of a skill", () => {
  const waitWith = (gifts: Gifts): number => {
    const fight = meet([], gifts);

    run(fight, 1, ["whirlwind"]);

    return anaOf(fight).waits.whirlwind;
  };

  expect(waitWith(having("haste")) / waitWith(NO_GIFTS)).toBeCloseTo(
    1 - BLESSING_NUMBERS.haste.percent / 100,
    1,
  );
});

test("the star fills the power sooner, always with whole numbers and never too much", () => {
  const powerAfter = (gifts: Gifts, power: number): number => {
    const fight = meet([stand("cashew", before())]);

    fight.place("ana", { ...placePlayer(HERE, { gifts }), power });
    run(fight, SWING_STEPS, ["swing"]);

    return anaOf(fight).power;
  };

  const more = powerAfter(having("star"), 0);

  expect(more).toBeGreaterThan(powerAfter(NO_GIFTS, 0));
  expect(Number.isInteger(more)).toBe(true);
  expect(powerAfter(having("star"), SKY_SWORD.damageToFill - 1)).toBe(SKY_SWORD.damageToFill);
});
