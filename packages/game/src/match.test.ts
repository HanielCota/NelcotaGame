import { expect, test } from "bun:test";

import { type PlaceName, PLACES } from "./map/places";
import { createMatch, type Match } from "./match";
import { BODY_RADIUS } from "./movement/body";
import { hasFloor } from "./movement/floor";
import { isInsideSolid } from "./movement/solids";
import { type Command, STANDING } from "./players/command";
import { FULL_HEALTH, isDodging, type Player } from "./players/player";
import { stepsIn } from "./time";
import { DUMMY_STRIKE } from "./training/dummies";

const EAST: Command = { ...STANDING, walk: { x: 1, z: 0 } };
const ROLL_EAST: Command = { ...EAST, wants: ["dodge"] };

function requirePlayer(player: Player | undefined): Player {
  if (player === undefined) {
    throw new Error("Nobody is there.");
  }

  return player;
}

const PLACE_NAMES = [
  "ranch",
  "crossroads",
  "bandstand",
  "lagoon",
  "marsh",
  "quarry",
  "stoneCircle",
] as const satisfies readonly PlaceName[];

test.each(PLACE_NAMES)(
  "four people arrive together at the place %s, side by side and on firm ground",
  (place) => {
    const match = createMatch();
    const ids = ["ana", "bia", "caio", "davi"];

    for (const id of ids) {
      match.join(id, place, "swordswoman");
    }

    const people = ids.map((id) => requirePlayer(match.findPlayer(id)));
    const distances = people.flatMap((one, index) =>
      people.slice(index + 1).map((other) => Math.hypot(one.x - other.x, one.z - other.z)),
    );

    expect(people[0]).toMatchObject(PLACES[place]);
    expect(Math.min(...distances)).toBeGreaterThan(1);
    expect(people.every(hasFloor)).toBe(true);
    expect(people.some((person) => isInsideSolid(person, BODY_RADIUS))).toBe(false);
  },
);

test("each command moves only who gave it", () => {
  const match = createMatch();

  match.join("ana", "ranch", "swordswoman");
  match.join("bia", "ranch", "swordswoman");

  const { x, z } = requirePlayer(match.findPlayer("bia"));

  match.command("ana", EAST);
  match.step();
  match.step();

  expect(requirePlayer(match.findPlayer("ana")).x).toBeGreaterThan(PLACES.ranch.x);
  expect(match.findPlayer("bia")).toMatchObject({ x, z });
});

test("the same commands always give the same match", () => {
  const ends = [1, 2].map(() => {
    const match = createMatch();

    match.join("ana", "crossroads", "swordswoman");
    match.command("ana", { ...STANDING, walk: { x: 0.4, z: -0.8 }, wants: ["dodge"] });
    Array.from({ length: 200 }).forEach(match.step);

    return match.findPlayer("ana");
  });

  expect(ends[0]).toEqual(requirePlayer(ends[1]));
});

test("a dodge pressed and released between two steps still happens, only once", () => {
  const match = createMatch();

  match.join("ana", "ranch", "swordswoman");
  match.command("ana", ROLL_EAST);
  match.command("ana", EAST);
  match.step();

  expect(isDodging(requirePlayer(match.findPlayer("ana")))).toBe(true);

  Array.from({ length: 90 }).forEach(match.step);

  expect(isDodging(requirePlayer(match.findPlayer("ana")))).toBe(false);
});

test("a dodge asked a little before the rest ends is not lost", () => {
  const match = createMatch();

  match.join("ana", "stoneCircle", "swordswoman");
  match.command("ana", ROLL_EAST);
  Array.from({ length: 40 }).forEach(match.step);
  match.command("ana", ROLL_EAST);
  match.command("ana", EAST);
  match.step();

  expect(isDodging(requirePlayer(match.findPlayer("ana")))).toBe(false);

  Array.from({ length: 6 }).forEach(match.step);

  expect(isDodging(requirePlayer(match.findPlayer("ana")))).toBe(true);
});

test("a trip to another place leaves the person standing there", () => {
  const match = createMatch();

  match.join("ana", "ranch", "swordswoman");
  match.command("ana", EAST);
  match.step();
  match.travel("ana", "quarry");
  match.step();

  expect(match.findPlayer("ana")).toMatchObject({ ...PLACES.quarry, speed: 0 });
});

/** Somebody who stood beside the dummy that strikes for this long. */
function standByStriker(seconds: number): Match {
  const match = createMatch();
  const striker = match.readSurroundings().dummies.find(({ kind }) => kind === "striker");
  const isNear = ({ x, z }: Player): boolean =>
    Math.hypot(x - Number(striker?.x), z - Number(striker?.z)) < DUMMY_STRIKE.reach;

  match.join("ana", "ranch", "swordswoman");

  while (!isNear(requirePlayer(match.findPlayer("ana")))) {
    const { x, z } = requirePlayer(match.findPlayer("ana"));

    match.command("ana", {
      ...STANDING,
      walk: { x: Number(striker?.x) - x, z: Number(striker?.z) - z },
    });
    match.step();
  }

  match.command("ana", STANDING);
  Array.from({ length: stepsIn(seconds) }).forEach(match.step);

  return match;
}

test("a trip to another place does not heal", () => {
  const match = standByStriker(1);
  const { health } = requirePlayer(match.findPlayer("ana"));

  match.travel("ana", "quarry");

  expect(health).toBe(FULL_HEALTH - DUMMY_STRIKE.damage);
  expect(match.findPlayer("ana")).toMatchObject({ ...PLACES.quarry, health });
});

test("who fell cannot leave by a trip", () => {
  const match = standByStriker(60);
  const fallen = requirePlayer(match.findPlayer("ana"));

  match.travel("ana", "quarry");

  expect(fallen.health).toBe(0);
  expect(match.findPlayer("ana")).toEqual(fallen);
});

test("rejects a second person with the same id, and commands of who is not there", () => {
  const match = createMatch();

  match.join("ana", "ranch", "swordswoman");

  expect(() => match.join("ana", "ranch", "swordswoman")).toThrow("already");

  match.leave("ana");

  expect(match.findPlayer("ana")).toBeUndefined();
  expect(() => match.command("ana", EAST)).toThrow("Nobody");
  expect(() => match.travel("ana", "ranch")).toThrow("Nobody");
});
