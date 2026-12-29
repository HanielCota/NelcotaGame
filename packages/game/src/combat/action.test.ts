import { describe, expect, test } from "bun:test";

import { type GroundPoint, pointAhead } from "../geometry/shapes";
import { type Command, STANDING, type Want } from "../players/command";
import { placePlayer, type Player } from "../players/player";
import { stepPlayer } from "../players/step-player";
import { stepsIn } from "../time";
import { DASH, PARRY, SKY_SWORD, SWINGS, WHIRLWIND } from "./skills";

const HERE: GroundPoint = { x: 0, z: -38 };
const NORTH: GroundPoint = { x: 0, z: -1 };
const SOUTH: GroundPoint = { x: 0, z: 1 };

function ask(want: Want, more: Partial<Command> = {}): Command {
  return { ...STANDING, ...more, wants: [want] };
}

function play(player: Player, command: Command, seconds: number): Player {
  return Array.from({ length: stepsIn(seconds) }).reduce<Player>(
    (last) => stepPlayer(last, command, []),
    player,
  );
}

/** Starts a move once and then only walks. Tells how long the body took to obey. */
function secondsUntilWalking(want: Want): number {
  const strong = { ...placePlayer(HERE), power: SKY_SWORD.damageToFill };
  let player = stepPlayer(strong, ask(want, { target: pointAhead(HERE, 0, 5) }), []);
  let steps = 1;

  while (player.action.kind !== "free") {
    player = stepPlayer(player, { ...STANDING, walk: NORTH }, []);
    steps += 1;
  }

  return steps / stepsIn(1);
}

describe("whoever wants to walk", () => {
  test.each([
    ["dash", DASH.stopsAt, DASH.restsAt],
    ["whirlwind", WHIRLWIND.releasesAt, WHIRLWIND.restsAt],
    ["skySword", SKY_SWORD.landsAt, SKY_SWORD.restsAt],
    ["swing", SWINGS[0].landsAt, SWINGS[0].restsAt],
  ] as const)("leaves a %s right after it did its part", (want, doneAt, restsAt) => {
    const seconds = secondsUntilWalking(want);

    expect(seconds).toBeGreaterThan(doneAt);
    expect(seconds).toBeLessThanOrEqual(restsAt + 0.04);
  });

  test("does not leave a guard, which is a commitment", () => {
    expect(secondsUntilWalking("parry")).toBeCloseTo(PARRY.seconds, 1);
  });
});

/** How many swings start while the attack is held. */
function countSwings(walk: GroundPoint): number {
  let player = placePlayer(HERE);
  let swings = 0;

  for (let step = 0; step < stepsIn(3); step += 1) {
    player = stepPlayer(player, ask("swing", { walk }), []);
    swings += Number(player.action.kind === "swing" && player.action.steps === 1);
  }

  return swings;
}

test("a held attack has the same pace walking and standing", () => {
  expect(countSwings(SOUTH)).toBe(countSwings(STANDING.walk));
});

test("an attack goes farther when the person walks to where it cuts, and not away from it", () => {
  const target = pointAhead(HERE, 0, 8);
  const reachOf = (walk: GroundPoint): number =>
    play(placePlayer(HERE), ask("swing", { walk, target }), SWINGS[0].landsAt).z - HERE.z;

  expect(reachOf(SOUTH)).toBeGreaterThan(reachOf(STANDING.walk) + 0.4);
  expect(reachOf(NORTH)).toBeCloseTo(reachOf(STANDING.walk), 5);
});
