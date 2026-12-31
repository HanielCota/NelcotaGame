import { expect, test } from "bun:test";

import { Room } from "../apps/server/src/rooms/room";
import type { ShownMatch } from "../apps/web/src/app/match/shown-match";
import {
  type Command,
  createMatch,
  DUMMY_STRIKE,
  type GroundPoint,
  headingTo,
  metersBetween,
  PLACES,
  pointAhead,
  RUN_METERS_PER_SECOND,
  STANDING,
  STEP_SECONDS,
  stepsIn,
} from "../packages/game/src/game";
import { type Delay, NETWORKS, play, RemotePage } from "./remote-page";

/** On the border itself, one step is enough to change the answer. */
const BORDER_METERS = RUN_METERS_PER_SECOND * STEP_SECONDS * 2;

/** The dummy of the ranch that gives the blows back. */
function findStriker(): GroundPoint {
  const striker = createMatch()
    .readSurroundings()
    .dummies.find(({ kind }) => kind === "striker");

  if (striker === undefined) {
    throw new Error("No dummy strikes back.");
  }

  return striker;
}

const STRIKER = findStriker();

/** Nothing stands between the dummy and the middle of the ranch. */
const OPEN_SIDE = headingTo(STRIKER, PLACES.ranch);

function strikeSecondsIn(picture: ShownMatch | undefined): number {
  return Number(picture?.dummies.find(({ kind }) => kind === "striker")?.strikeSeconds);
}

/** Every blow that the page showed, away from the border: if somebody was under it, and if it hurt. */
function readLandings(pictures: readonly ShownMatch[]): { isInside: boolean; isHurt: boolean }[] {
  return pictures.flatMap((picture, index) => {
    const isLanding =
      strikeSecondsIn(pictures[index - 1]) < DUMMY_STRIKE.landsAt &&
      strikeSecondsIn(picture) >= DUMMY_STRIKE.landsAt;
    const beyond = metersBetween(STRIKER, picture.player) - DUMMY_STRIKE.reach;

    if (!isLanding || Math.abs(beyond) < BORDER_METERS) {
      return [];
    }

    const answers = pictures.slice(index, index + stepsIn(0.7)).flatMap(({ events }) => events);

    return [{ isInside: beyond < 0, isHurt: answers.some(({ kind }) => kind === "hurt") }];
  });
}

/** Walks to this distance from the dummy. */
function walkTo(meters: number, { pictures }: RemotePage): Command {
  const { x, z } = pictures.at(-1)?.player ?? PLACES.ranch;
  const place = pointAhead(STRIKER, OPEN_SIDE, meters);

  return { ...STANDING, walk: { x: (place.x - x) * 4, z: (place.z - z) * 4 } };
}

/** In and out of the reach, as fast as somebody runs. */
function crossTheBorder(delay: Delay, firstSide: 1 | -1): { isInside: boolean; isHurt: boolean }[] {
  const room = new Room("ABCDEFGH");
  const page = new RemotePage(room, delay, "ranch");

  play(room, [{ page, commandAt: () => walkTo(DUMMY_STRIKE.reach, page) }], 8);

  const quiet = page.pictures.length;
  const farAt = (step: number): number => Math.sin(step / 11) * 0.9 * firstSide;

  play(room, [{ page, commandAt: (step) => walkTo(DUMMY_STRIKE.reach + farAt(step), page) }], 20);

  return readLandings(page.pictures.slice(quiet));
}

test.each(NETWORKS)("a blow hurts who is seen under it, and nobody else, on %s", (_, delay) => {
  // The walk and the blows can fall into the same rhythm: starting from both sides meets both cases.
  const landings = [...crossTheBorder(delay, 1), ...crossTheBorder(delay, -1)];

  expect(new Set(landings.map(({ isInside }) => isInside))).toEqual(new Set([true, false]));
  expect(landings.filter(({ isInside, isHurt }) => isInside !== isHurt)).toEqual([]);
});
