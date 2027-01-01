import { describe, expect, test } from "bun:test";

import { type GroundPoint, headingTo, pointAhead } from "../geometry/shapes";
import { type Command, STANDING, type Want } from "../players/command";
import { placePlayer, type Player } from "../players/player";
import { stepPlayer } from "../players/step-player";
import { stepsIn } from "../time";
import { DUMMY_STRIKE } from "../training/dummies";
import type { Foe } from "./foe";
import { deflect } from "./received/parry";
import { COUNTER, DASH, FINISH, PARRY, SWINGS } from "./skills";
import { landStrike, type Strike } from "./strikes";

const HERE: GroundPoint = { x: 0, z: -38 };
const NORTH = Math.PI;

function foeAt(meters: number, heading = 0): Foe {
  return { id: "foe", radius: 0.4, ...pointAhead(HERE, heading, meters) };
}

function ask(want: Want, more: Partial<Command> = {}): Command {
  return { ...STANDING, ...more, wants: [want] };
}

interface Played {
  readonly player: Player;
  readonly strikes: Strike[];
}

/** Plays a command for a while, and collects every blow that lands. */
function play(player: Player, command: Command, foes: readonly Foe[], seconds: number): Played {
  const strikes: Strike[] = [];
  let next = player;

  for (let step = 0; step < stepsIn(seconds); step += 1) {
    next = stepPlayer(next, command, foes);

    const strike = landStrike(next, foes, DUMMY_STRIKE.damage);

    if (strike !== null) {
      strikes.push(strike);
    }
  }

  return { player: next, strikes };
}

/** Only presses the key once. */
function press(player: Player, command: Command, foes: readonly Foe[], seconds: number): Played {
  const first = stepPlayer(player, command, foes);

  return play(first, { ...command, wants: [] }, foes, seconds);
}

function answerTo(foe: Foe, seconds: number): Player {
  const answer = deflect(press(placePlayer(HERE), ask("parry"), [foe], seconds).player, foe);

  if (answer === null) {
    throw new Error("The guard was late.");
  }

  return answer;
}

function damagesOf(strikes: readonly Strike[]): number[] {
  return strikes.flatMap(({ hits }) => hits.map(({ damage }) => damage));
}

describe("the combo", () => {
  test("goes on while the key is held: one sword, the other and both", () => {
    const { strikes } = play(placePlayer(HERE), ask("swing"), [foeAt(1.8)], 1.3);

    expect(strikes.map(({ kind }) => kind)).toEqual(["swing", "swing", "spin"]);
    expect(damagesOf(strikes)).toEqual(SWINGS.map(({ damage }) => damage));
  });

  test("starts again after a rest", () => {
    const first = press(placePlayer(HERE), ask("swing"), [], 1);
    const second = stepPlayer(first.player, ask("swing"), []);

    expect(second.action).toMatchObject({ kind: "swing", combo: 0 });
  });

  test("turns and steps to who is near, and reaches everybody that it chooses", () => {
    for (const meters of [0.8, 1.5, 2.5, 3.7]) {
      const foe = foeAt(meters, NORTH);
      const { strikes, player } = press(placePlayer(HERE), ask("swing"), [foe], 0.3);

      expect(damagesOf(strikes)).toEqual([SWINGS[0].damage]);
      expect(Math.abs(player.heading)).toBeCloseTo(NORTH, 1);
    }
  });

  test("does not turn to who is behind the pointer", () => {
    const target = pointAhead(HERE, 0, 5);
    const { strikes } = press(placePlayer(HERE), ask("swing", { target }), [foeAt(2, NORTH)], 0.3);

    expect(damagesOf(strikes)).toEqual([]);
  });

  test("walking ends the pose after the cut, and never before it", () => {
    const walk = { x: 1, z: 0 };
    const first = stepPlayer(placePlayer(HERE), ask("swing", { walk }), []);
    const before = play(first, { ...STANDING, walk }, [], SWINGS[0].landsAt).player;
    const after = play(first, { ...STANDING, walk }, [], SWINGS[0].restsAt).player;

    expect(before.action.kind).toBe("swing");
    expect(after.action.kind).toBe("free");
  });
});

describe("the dash", () => {
  test("goes six meters through everybody, cuts them at the end and opens the strongest swing", () => {
    const foes = [foeAt(2), { ...foeAt(4.5), id: "other" }];
    const target = pointAhead(HERE, 0, 8);
    const { player, strikes } = press(placePlayer(HERE), ask("dash", { target }), foes, 0.5);

    expect(damagesOf(strikes)).toEqual([DASH.damage, DASH.damage]);
    expect(player.z - HERE.z).toBeCloseTo(DASH.meters, 1);
    expect(stepPlayer(player, ask("swing"), foes).action).toMatchObject({
      kind: "swing",
      combo: 2,
    });
  });

  test("waits before the next one", () => {
    const { player } = press(placePlayer(HERE), ask("dash"), [], 2);

    expect(stepPlayer(player, ask("dash"), []).action.kind).toBe("free");
  });
});

describe("the guard", () => {
  const foe = foeAt(1.6);

  function guardFor(seconds: number): Player {
    return press(placePlayer(HERE), ask("parry"), [foe], seconds).player;
  }

  test("a blow in the first moments gets two answers, from behind", () => {
    const answer = answerTo(foe, PARRY.perfectSeconds / 2);
    const { strikes, player } = play(answer, STANDING, [foe], 1);

    expect(damagesOf(strikes)).toEqual([
      COUNTER.damage + DUMMY_STRIKE.damage,
      FINISH.damage + DUMMY_STRIKE.damage * FINISH.returnedShare,
    ]);
    expect(player.z).toBeGreaterThan(foe.z + foe.radius);
    expect(Math.abs(player.heading)).toBeCloseTo(Math.abs(headingTo(player, foe)), 1);
  });

  test("a later blow gets one answer, and too late gets none", () => {
    const answer = answerTo(foe, (PARRY.perfectSeconds + PARRY.windowSeconds) / 2);
    const { strikes } = play(answer, STANDING, [foe], 1);

    expect(damagesOf(strikes)).toHaveLength(1);
    expect(deflect(guardFor(PARRY.windowSeconds), foe)).toBeNull();
    expect(deflect(placePlayer(HERE), foe)).toBeNull();
  });

  test("is a commitment that not even a dodge cuts", () => {
    expect(stepPlayer(guardFor(0.6), ask("dodge"), []).action.kind).toBe("parry");
  });
});
