import { expect, test } from "bun:test";

import { isInReach } from "../enemies/enemy";
import { PLACES } from "../map/places";
import { createMatch } from "../match";
import { stepsIn } from "../time";
import { type Body, guessStep } from "./body";
import { type Command, STANDING } from "./command";
import { placePlayer } from "./player";

const EAST: Command = { ...STANDING, walk: { x: 1, z: 0 } };

/** Every kind of thing that somebody does alone: runs, sprints, rolls, strikes twice and turns back. */
function commandAt(step: number): Command {
  switch (step) {
    case 10:
      return { ...EAST, wants: ["dodge"] };
    case 60:
    case 70:
      return { ...EAST, wants: ["swing"] };
    case 35:
    case 36:
    case 37:
    case 38:
      return { ...EAST, isSprinting: true };
    case 130:
      return { ...EAST, wants: ["dash"] };
    default:
      return step > 100 ? { ...STANDING, walk: { x: -0.4, z: 0.6 } } : EAST;
  }
}

test("a guess goes exactly where the match goes, while nobody gives a blow", () => {
  const match = createMatch();

  match.join("ana", "ranch", "swordswoman");

  let guess: Body = { player: placePlayer(PLACES.ranch), presses: new Map() };

  for (let step = 0; step < stepsIn(4); step += 1) {
    const { dummies, enemies } = match.readSurroundings();
    const command = commandAt(step);

    const foes = [...dummies, ...enemies.filter(isInReach)];

    guess = guessStep(guess, command, { foes, rocks: [] });
    match.command("ana", command);
    match.step();

    expect(match.findBody("ana")).toEqual(guess);
  }

  expect(guess.player.x).not.toBeCloseTo(PLACES.ranch.x, 0);
});

test("nobody has the body of who left", () => {
  const match = createMatch();

  match.join("ana", "ranch", "swordswoman");
  match.leave("ana");

  expect(match.findBody("ana")).toBeUndefined();
});
