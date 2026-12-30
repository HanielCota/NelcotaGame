import { expect, test } from "bun:test";

import {
  type Command,
  FULL_HEALTH,
  type GroundPoint,
  PLACES,
  RUN_METERS_PER_SECOND,
  STANDING,
} from "@nelcota/game";

import { playLocalMatch } from "./local-match";
import type { PlayedMatch, ShownPlayer } from "./shown-match";

const EAST: Command = { ...STANDING, walk: { x: 1, z: 0 } };

/** Runs to the east for a while, on a screen that draws this many times per second. */
function runOn(framesPerSecond: number, seconds: number): ShownPlayer[] {
  const match = playLocalMatch("ranch", "swordswoman");

  return Array.from(
    { length: framesPerSecond * seconds },
    () => match.advance(EAST, 1 / framesPerSecond).player,
  );
}

test.each([30, 60, 144])("somebody goes as far on a screen of %d frames per second", (frames) => {
  const reference = runOn(60, 1).at(-1)?.x;

  // Two steps of the match, which may still be waiting for the next picture.
  expect(Math.abs(Number(runOn(frames, 1).at(-1)?.x) - Number(reference))).toBeLessThan(0.22);
});

test("on a fast screen every picture is a little ahead of the last one", () => {
  const places = runOn(144, 1).map(({ x }) => x);
  const advances = places.slice(73).map((x, index) => x - Number(places[index + 72]));
  const usual = RUN_METERS_PER_SECOND / 144;

  expect(Math.min(...advances)).toBeGreaterThan(usual * 0.9);
  expect(Math.max(...advances)).toBeLessThan(usual * 1.1);
});

test("traveling arrives at once, without sliding over the map", () => {
  const match = playLocalMatch("ranch", "swordswoman");

  match.advance(EAST, 0.5);
  match.travel("lagoon");

  const { x, z, speed } = match.advance(STANDING, 0.02).player;

  expect({ x, z }).toEqual({ x: PLACES.lagoon.x, z: PLACES.lagoon.z });
  expect(speed).toBe(0);
});

function findStriker(match: PlayedMatch): GroundPoint | null {
  return match.advance(STANDING, 0).dummies.find(({ kind }) => kind === "striker") ?? null;
}

test("who fell stands at the ranch at once, without sliding over the map", () => {
  const match = playLocalMatch("ranch", "swordswoman");
  const target = findStriker(match);
  const wait = (seconds: number): ShownPlayer[] =>
    Array.from({ length: seconds * 10 }, () => match.advance(STANDING, 0.1).player);

  match.advance({ ...STANDING, target, wants: ["dash"] }, 0.1);

  expect(wait(60).at(-1)?.health).toBe(0);

  const { player, events } = match.advance({ ...STANDING, wants: ["rise"] }, 1.5 / 60);

  expect(events.map(({ kind }) => kind)).toEqual(["rose"]);
  expect(player).toMatchObject({ ...PLACES.ranch, health: FULL_HEALTH });
});

test("a move goes on a little in every picture, also between two steps of the match", () => {
  const match = playLocalMatch("ranch", "swordswoman");
  const moments = Array.from(
    { length: 40 },
    () => match.advance({ ...STANDING, wants: ["swing"] }, 1 / 240).player.actionSeconds,
  ).slice(8);
  const advances = moments.slice(1).map((moment, index) => moment - Number(moments[index]));

  expect(Math.min(...advances)).toBeCloseTo(1 / 240, 5);
  expect(Math.max(...advances)).toBeCloseTo(1 / 240, 5);
});

test("every event of a dash arrives once, even on a screen slower than the match", () => {
  const match = playLocalMatch("ranch", "swordswoman");
  const events = [
    ...match.advance({ ...STANDING, wants: ["dash"] }, 0.1).events,
    ...Array.from({ length: 5 }, () => match.advance(STANDING, 0.1).events).flat(),
  ];

  expect(events.map(({ kind }) => kind)).toEqual(["started", "landed", "hit"]);
});

test("an enemy moves a little in every picture, and never jumps", () => {
  const match = playLocalMatch("bandstand", "swordswoman");
  const west: Command = { ...STANDING, walk: { x: -1, z: 0 } };
  const pictures = Array.from({ length: 144 * 5 }, () => match.advance(west, 1 / 144).enemies);
  const moves = pictures.slice(1).flatMap((enemies, index) =>
    enemies.map(({ x, z, height }, place) => {
      const before = pictures[index]?.[place];

      return Math.hypot(
        x - Number(before?.x),
        z - Number(before?.z),
        height - Number(before?.height),
      );
    }),
  );

  expect(Math.max(...moves)).toBeGreaterThan(0);
  expect(Math.max(...moves)).toBeLessThan(0.15);
});
