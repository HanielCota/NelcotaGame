import { describe, expect, test } from "bun:test";

import { bossesOf } from "../enemies/bosses";
import type { EnemyKind } from "../enemies/traits";
import type { Fight } from "../fight";
import { type Phase, PHASE_REST_SECONDS } from "../phase";
import { placePlayer } from "../players/player";
import { stepsIn } from "../time";
import {
  before,
  giftsOf,
  having,
  HERE,
  HERO,
  meet,
  run,
  stand,
  SWING_STEPS,
} from "./blessed-fight-sample";
import { type Gifts, NO_GIFTS } from "./blessings";
import { OFFER_SIZE } from "./offers";

/** A boss that falls with the first blow, because its great moment has already passed. */
function meetWeakBoss(kind: EnemyKind = "stoneCashew", phase: Phase = 1): Fight {
  const boss = { ...stand(kind, before(), { health: 1 }), outburstWait: 600 };

  return meet([boss], NO_GIFTS, phase);
}

describe("a boss that falls", () => {
  test("offers two blessings to each person, wherever they are", () => {
    const fight = meetWeakBoss();

    run(fight, SWING_STEPS, ["swing"]);

    expect(giftsOf(fight, "ana")?.offer).toHaveLength(OFFER_SIZE);
    expect(giftsOf(fight, "bia")?.offer).toHaveLength(OFFER_SIZE);
  });

  test("offers nothing the second time in the same phase", () => {
    const fight = meetWeakBoss();

    fight.progress.count("stoneCashew");
    run(fight, SWING_STEPS, ["swing"]);

    expect(giftsOf(fight, "ana")).toEqual(NO_GIFTS);
  });

  test("offers nothing when it is a common cashew", () => {
    const fight = meetWeakBoss("cashew");

    run(fight, SWING_STEPS, ["swing"]);

    expect(giftsOf(fight, "ana")).toEqual(NO_GIFTS);
  });

  test("offers nothing when nobody is left to fight", () => {
    const fight = meetWeakBoss("cajuBravo", 6);

    run(fight, SWING_STEPS, ["swing"]);

    expect(fight.progress.isDecided).toBe(true);
    expect(giftsOf(fight, "ana")).toEqual(NO_GIFTS);
  });

  test("also counts for who arrives later", () => {
    const fight = meetWeakBoss();

    run(fight, SWING_STEPS, ["swing"]);
    fight.enter("caio", "ranch", HERO);

    expect(giftsOf(fight, "caio")?.offer).toHaveLength(OFFER_SIZE);
  });
});

describe("the choice", () => {
  const offering: Gifts = { taken: [], offer: ["fury", "bark"], owed: 0 };

  test("is of one person, once, and everybody hears of it", () => {
    const fight = meet([], offering);

    fight.bless("ana", "bark");
    fight.bless("ana", "fury"); // a second click of the same choice

    expect(run(fight, 1)).toContainEqual({
      kind: "blessed",
      who: "ana",
      blessing: "bark",
      x: HERE.x,
      z: HERE.z,
    });
    expect(giftsOf(fight, "ana")).toEqual(having("bark"));
    expect(giftsOf(fight, "bia")).toEqual(NO_GIFTS);
  });

  test("ignores what was not offered, and who is not in the match", () => {
    const fight = meet([], offering);

    fight.bless("ana", "thunder");
    fight.bless("bia", "fury");
    fight.bless("nobody", "fury");

    expect(giftsOf(fight, "ana")).toEqual(offering);
    expect(giftsOf(fight, "bia")).toEqual(NO_GIFTS);
    expect(run(fight, 1)).toEqual([]);
  });

  test("lasts after a fall and in the next phase", () => {
    const fight = meet([], having("fury"));

    fight.place("ana", { ...placePlayer(HERE, { gifts: having("fury") }), health: 0 });
    fight.progress.defeatedBosses = bossesOf(1);
    run(fight, stepsIn(PHASE_REST_SECONDS));

    expect(fight.progress.phase).toBe(2);
    expect(giftsOf(fight, "ana")).toEqual(having("fury"));
  });
});
