import { describe, expect, test } from "bun:test";

import { NO_GIFTS } from "../blessings/blessings";
import { Horde } from "../enemies/horde";
import { Fight } from "../fight";
import { pointAhead } from "../geometry/shapes";
import { DUMMY_SPOTS } from "../map/training-yard";
import { createMatch } from "../match";
import type { MatchEvent } from "../match-event";
import { STANDING, type Want } from "../players/command";
import { HEROES, type HeroKind } from "../players/hero";
import { type Build, NO_KIT, placePlayer, POWER_TO_FILL } from "../players/player";
import { STEPS_PER_SECOND, stepsIn } from "../time";
import { MOVE_NUMBERS } from "./move-numbers";
import {
  damageWith,
  NO_LEVELS,
  priceOfLevel,
  TOP_LEVEL,
  UPGRADED_MOVES,
  waitWith,
} from "./upgrades";

const [STRAW] = DUMMY_SPOTS;
const TOP_LEVELS = { swing: 5, whirlwind: 5, dash: 5, parry: 5, skySword: 5 };

/** Somebody in front of the dummy that only takes blows. */
function train(build: Partial<Build>, meters = 1.6): Fight {
  const fight = new Fight(1, new Horde([]));
  const player = placePlayer(pointAhead(STRAW, Math.PI, meters), build);

  fight.place("ana", { ...player, power: POWER_TO_FILL[player.hero] });

  return fight;
}

function run(fight: Fight, want: Want, seconds: number): MatchEvent[] {
  fight.wish("ana", { ...STANDING, wants: [want] });

  return Array.from({ length: stepsIn(seconds) }, () => fight.step()).flat();
}

/** The strongest blow that this move gives to the dummy. */
function blowOf(build: Partial<Build>, want: Want): number {
  const hits = run(train(build), want, 3).flatMap((event) =>
    event.kind === "hit" ? [event.damage] : [],
  );

  return Math.max(...hits);
}

/** How many steps are left right after the move starts. */
function waitAfter(build: Build, move: "whirlwind" | "dash" | "parry"): number | undefined {
  const fight = train(build, 8);

  run(fight, move, 1 / STEPS_PER_SECOND);

  return fight.players.get("ana")?.waits[move];
}

describe("a level", () => {
  test("gives a tenth more damage and takes some of the wait, and the first one starts from the usual", () => {
    expect([0, 1, TOP_LEVEL].map((level) => damageWith(level, 10))).toEqual([10, 11, 15]);
    expect([0, 1, TOP_LEVEL].map((level) => waitWith(level, 5))).toEqual([5, 4.7, 3.5]);
  });

  test("costs more than the one before it, and only the ones that exist have a price", () => {
    const levels = [0, 1, 2, 3, 4, 5, 6, 1.5, -1, Number.NaN];

    expect(levels.map((level) => priceOfLevel("dash", level))).toEqual([
      null,
      60,
      120,
      240,
      400,
      600,
      null,
      null,
      null,
      null,
    ]);
    expect(priceOfLevel("skySword", 1)).toBe(90);
  });
});

/** With what each one hurts. The mage has two that hurt nobody. */
const HERO_MOVES = HEROES.flatMap((hero) =>
  UPGRADED_MOVES.flatMap((move) => {
    const { damage } = MOVE_NUMBERS[hero][move];

    return damage === null ? [] : [[hero, move, damage] as const];
  }),
);

describe("in the match", () => {
  // The guard needs a blow to answer, and the last arrow of the combo needs the first two.
  test.each(
    HERO_MOVES.filter(
      ([hero, move]) => move !== "swing" && !(hero === "swordswoman" && move === "parry"),
    ),
  )(
    "the %s gives half as much damage more with the best %s, and the other moves stay as they were",
    (hero: HeroKind, move, usual) => {
      const steady = blowOf({ hero }, move) / usual;

      expect(blowOf({ hero, levels: { ...NO_LEVELS, [move]: TOP_LEVEL } }, move)).toBeCloseTo(
        1.5 * steady * usual,
      );
      expect(blowOf({ hero, levels: { ...TOP_LEVELS, [move]: 0 } }, move)).toBeCloseTo(
        steady * usual,
      );
    },
  );

  test.each([
    ["swordswoman", "dash"],
    ["swordswoman", "whirlwind"],
    ["swordswoman", "parry"],
    ["iceArcher", "dash"],
    ["iceArcher", "whirlwind"],
    ["iceArcher", "parry"],
    ["eclipseMage", "dash"],
    ["eclipseMage", "whirlwind"],
    ["eclipseMage", "parry"],
  ] as const)("the %s waits less for a better %s", (hero, move) => {
    const wait = Number(MOVE_NUMBERS[hero][move].wait);

    expect(waitAfter({ hero, gifts: NO_GIFTS, ...NO_KIT }, move)).toBe(stepsIn(wait) - 1);
    expect(
      waitAfter(
        { hero, gifts: NO_GIFTS, ...NO_KIT, levels: { ...NO_LEVELS, [move]: TOP_LEVEL } },
        move,
      ),
    ).toBe(stepsIn(wait * 0.7) - 1);
  });

  test("a better blow does not fill the power sooner", () => {
    const fight = train({ levels: TOP_LEVELS });

    fight.place("ana", { ...placePlayer(pointAhead(STRAW, Math.PI, 1.6), { levels: TOP_LEVELS }) });
    run(fight, "swing", 0.3);

    expect(fight.players.get("ana")?.power).toBe(10);
  });

  test("the levels stay after a trip, a fall and another phase", () => {
    const levels = { ...NO_LEVELS, dash: 3 };
    const match = createMatch();

    match.join("ana", "ranch", "iceArcher", { ...NO_KIT, levels });
    match.travel("ana", "lagoon");
    expect(match.findPlayer("ana")).toMatchObject({ hero: "iceArcher", levels });

    const fight = train({ hero: "iceArcher", levels });
    const fallen = { kind: "fallen", steps: stepsIn(10) } as const;

    fight.place("ana", {
      ...placePlayer(STRAW, { hero: "iceArcher", levels }),
      action: fallen,
      health: 0,
    });
    run(fight, "rise", 0.1);
    expect(fight.players.get("ana")).toMatchObject({ hero: "iceArcher", levels, health: 100 });
  });
});
