import { describe, expect, test } from "bun:test";

import { Room } from "../apps/server/src/rooms/room";
import type { ShownMatch } from "../apps/web/src/app/match/shown-match";
import {
  type Command,
  createMatch,
  HURL,
  ICE_VOLLEY,
  PLACES,
  RUN_METERS_PER_SECOND,
  STANDING,
  STEP_SECONDS,
  stepsIn,
  type StrikeKind,
  type Want,
} from "../packages/game/src/game";
import { FAST, NETWORKS, play, RemotePage, UNEVEN } from "./remote-page";
import { watchFights } from "./test-fight";

/** The biggest distance between one picture and the next one. */
function biggestStride(places: readonly { x: number; z: number }[]): number {
  return Math.max(
    ...places
      .slice(1)
      .map(({ x, z }, index) =>
        Math.hypot(x - Number(places[index]?.x), z - Number(places[index]?.z)),
      ),
  );
}

const RUN_STRIDE = RUN_METERS_PER_SECOND * STEP_SECONDS;

/** Runs from one side to the other, without a fight. */
/** No cashew reaches who only walks around here, so nothing but the walk moves them. */
const QUIET_PLACE = "bandstand";

function pace(step: number): Command {
  return { ...STANDING, walk: { x: Math.sin(step / 40), z: Math.cos(step / 55) * 0.4 } };
}

const stand = (): Command => STANDING;

const pressAt =
  (want: Want, moment: number) =>
  (step: number): Command => ({ ...STANDING, wants: step === moment ? [want] : [] });

function hitsOf({ pictures }: RemotePage): string[] {
  return pictures
    .flatMap(({ events }) => events)
    .flatMap((event) => (event.kind === "hit" ? [event.who] : []));
}

function landingsOf({ pictures }: RemotePage, strike: StrikeKind): number {
  return pictures
    .flatMap(({ events }) => events)
    .filter((event) => event.kind === "landed" && event.strike === strike).length;
}

/** At the ranch no enemy pushes anybody. */
describe.each(NETWORKS)("the own body, on %s", (_, delay, mostMeters) => {
  test("answers in the next picture and never jumps", () => {
    const room = new Room("ABCDEFGH");
    const page = new RemotePage(room, delay, "ranch");

    play(room, [{ page, commandAt: stand }], 1);

    const quiet = page.pictures.length;

    play(room, [{ page, commandAt: pace }], 6);

    const places = page.pictures.slice(quiet).map(({ player }) => player);

    expect(places[1]?.speed).toBeGreaterThan(0);
    expect(biggestStride(places)).toBeLessThan(RUN_STRIDE * 1.5);
  });

  test("is always where it would be without a network", () => {
    const room = new Room("ABCDEFGH");
    const page = new RemotePage(room, delay, "ranch");
    const alone = createMatch();

    alone.join("ana", "ranch", "swordswoman");

    play(room, [{ page, commandAt: stand }], 1);

    const quiet = page.pictures.length;

    play(room, [{ page, commandAt: pace }], 6);

    const gaps = page.pictures.slice(quiet).map(({ player }, step) => {
      const own = alone.findPlayer("ana"); // a picture shows where the step begins

      alone.command("ana", pace(step));
      alone.step();

      return Math.hypot(player.x - Number(own?.x), player.z - Number(own?.z));
    });

    expect(gaps).toHaveLength(stepsIn(6));
    expect(Math.max(...gaps)).toBeLessThan(mostMeters);
  });
});

describe.each(NETWORKS)("a friend, on %s", (_, delay, _mostMeters) => {
  test("is seen where they went, moving without jumps", () => {
    const room = new Room("ABCDEFGH");
    const ana = new RemotePage(room, delay, QUIET_PLACE);
    const bia = new RemotePage(room, delay, QUIET_PLACE);
    const watching = { page: bia, commandAt: stand };

    play(room, [{ page: ana, commandAt: pace }, watching], 6);
    play(room, [{ page: ana, commandAt: stand }, watching], 2);

    const seen = bia.pictures.flatMap(({ friends }) => friends.slice(0, 1));
    const own = ana.pictures.at(-1)?.player;

    expect(biggestStride(seen)).toBeGreaterThan(RUN_STRIDE / 2);
    expect(biggestStride(seen)).toBeLessThan(RUN_STRIDE * 1.7);
    expect(seen.at(-1)?.x).toBeCloseTo(Number(own?.x), 2);
    expect(seen.at(-1)?.z).toBeCloseTo(Number(own?.z), 2);
  });

  test("dashes and hits once for each one, with the right name", () => {
    const room = new Room("ABCDEFGH");
    const ana = new RemotePage(room, delay, "ranch");
    const bia = new RemotePage(room, delay, "ranch");

    play(
      room,
      [
        { page: ana, commandAt: pressAt("dash", 60) },
        { page: bia, commandAt: stand },
      ],
      3,
    );

    expect(hitsOf(ana)).toEqual(["me"]);
    expect(hitsOf(bia)).toEqual(["player-1"]);
  });
});

test.each(NETWORKS)("an archer, on %s, shoots each arrow once for everybody", (_, delay) => {
  const room = new Room("ABCDEFGH");
  const ana = new RemotePage(room, delay, "ranch", "iceArcher");
  const bia = new RemotePage(room, delay, "ranch");
  const together = (
    commandAt: (step: number) => Command,
  ): { page: RemotePage; commandAt: typeof commandAt }[] => [
    { page: ana, commandAt },
    { page: bia, commandAt: stand },
  ];

  play(room, together(stand), 1);

  const quiet = ana.pictures.length;

  play(room, together(pressAt("swing", 0)), 1);
  play(room, together(pressAt("parry", 0)), 2);

  const own = ana.pictures.slice(quiet).map(({ player }) => player);
  const seen = bia.pictures.flatMap(({ friends }) => friends);
  const arrowsOf = ({ pictures }: RemotePage): Set<string> =>
    new Set(pictures.flatMap(({ arrows }) => arrows.map(({ id, owner }) => `${id} ${owner}`)));

  expect(own.map(({ action }) => action.kind)).toContain("frostLeap");
  expect(biggestStride(own)).toBeLessThan(RUN_STRIDE * 3); // the leap itself is faster than a run
  expect(seen.map(({ action }) => action.kind)).toContain("shot");
  expect(seen.every(({ hero }) => hero === "iceArcher")).toBe(true);
  expect(arrowsOf(ana).size).toBe(1);
  expect(arrowsOf(bia).size).toBe(1);
  expect(hitsOf(ana)).not.toBeEmpty();
  expect(hitsOf(ana).length).toBe(hitsOf(bia).length);
});

test.each(NETWORKS)("the ice of an archer, on %s, is the same for everybody", (_, delay) => {
  const room = new Room("ABCDEFGH");
  const ana = new RemotePage(room, delay, "ranch", "iceArcher");
  const bia = new RemotePage(room, delay, "ranch");
  const together = (
    commandAt: (step: number) => Command,
  ): { page: RemotePage; commandAt: typeof commandAt }[] => [
    { page: ana, commandAt },
    { page: bia, commandAt: stand },
  ];

  play(room, together(stand), 1);
  play(room, together(pressAt("dash", 0)), 2);
  play(room, together(pressAt("whirlwind", 0)), 4);
  play(room, together(pressAt("parry", 0)), 2);

  const own = ana.pictures.map(({ player }) => player.action.kind);
  const seen = bia.pictures.flatMap(({ friends }) => friends.map(({ action }) => action.kind));
  const arrowsOf = ({ pictures }: RemotePage): Set<string> =>
    new Set(pictures.flatMap(({ arrows }) => arrows.map(({ id }) => id)));
  const rainsOf = ({ pictures }: RemotePage): Set<string> =>
    new Set(pictures.flatMap(({ arrowRains }) => arrowRains.map(({ id }) => id)));

  for (const move of ["iceVolley", "arrowRain", "frostLeap"] as const) {
    expect(own).toContain(move);
    expect(seen).toContain(move);
  }

  expect(arrowsOf(ana).size).toBe(ICE_VOLLEY.arrows);
  expect(rainsOf(ana).size).toBe(1);
  expect(rainsOf(ana)).toEqual(rainsOf(bia));
  expect(landingsOf(ana, "frostNova")).toBe(1);
  expect(landingsOf(bia, "frostNova")).toBe(1);
  expect(hitsOf(ana).length).toBe(hitsOf(bia).length);
});

test("who is taken to another place arrives at once, and the friend sees it without a slide over the map", () => {
  using fights = watchFights();
  const room = new Room("ABCDEFGH");
  const ana = new RemotePage(room, UNEVEN, "ranch");
  const bia = new RemotePage(room, UNEVEN, "ranch");
  const both = [
    { page: ana, commandAt: stand },
    { page: bia, commandAt: stand },
  ];

  play(room, both, 1);
  fights.moveTo("player-1", "lagoon");
  play(room, both, 2);

  const isOnTheWay = ({ x, z }: { x: number; z: number }): boolean =>
    [PLACES.ranch, PLACES.lagoon].every((place) => Math.hypot(place.x - x, place.z - z) > 0.01);

  expect(ana.pictures.at(-1)?.player).toMatchObject(PLACES.lagoon);
  expect(ana.pictures.map(({ player }) => player).filter(isOnTheWay)).toEqual([]);
  expect(bia.pictures.flatMap(({ friends }) => friends).filter(isOnTheWay)).toEqual([]);
});

test("without the server, the body stops after a while instead of walking alone", () => {
  const room = new Room("ABCDEFGH");
  const page = new RemotePage(room, FAST, "crossroads");

  play(room, [{ page, commandAt: stand }], 1);

  for (let step = 0; step < stepsIn(5); step += 1) {
    page.listen();
    page.draw({ ...STANDING, walk: { x: 0, z: 1 } });
  }

  const [last, before] = [page.pictures.at(-1), page.pictures.at(-30)];

  expect(last?.player.z).toBeLessThan(PLACES.crossroads.z + RUN_METERS_PER_SECOND * 1.2);
  expect(last?.player.z).toBe(Number(before?.player.z));
});

/** Plays on a screen that draws this many times per second, whatever the pace of the match. */
function runOn(framesPerSecond: number, seconds: number, start: Partial<Start> = {}): ShownMatch[] {
  const { place = "ranch", first = STANDING, later = first } = start;
  const room = new Room("ABCDEFGH", { isAlone: true });
  const page = new RemotePage(room, FAST, place);
  let waiting = 0;

  play(room, [{ page, commandAt: stand }], 1);

  const quiet = page.pictures.length;

  for (let frame = 0; frame < framesPerSecond * seconds; frame += 1) {
    page.draw(frame === 0 ? first : later, 1 / framesPerSecond);
    waiting += 1 / framesPerSecond;

    while (waiting >= STEP_SECONDS) {
      page.listen();
      room.advance();
      waiting -= STEP_SECONDS;
    }
  }

  return page.pictures.slice(quiet);
}

interface Start {
  readonly place: keyof typeof PLACES;
  readonly first: Command;
  readonly later: Command;
}

const EAST: Command = { ...STANDING, walk: { x: 1, z: 0 } };

/** The mouse goes around the gravity mage, near and far, from the lift to the throw. */
function carryAround(step: number): Command {
  const { x, z } = PLACES[QUIET_PLACE];

  return {
    ...STANDING,
    target: {
      x: x + Math.sin(step / 30) * (5 + Math.sin(step / 17) * 2),
      z: z + Math.cos(step / 30) * 5,
    },
    wants: [...pressAt("whirlwind", 60)(step).wants, ...pressAt("swing", 300)(step).wants],
  };
}

/** From the hand of the gravity mage to what they hold, in each picture. */
function gapsToHand({ pictures }: RemotePage): number[] {
  return pictures.flatMap(({ grasps: [grasp], player: { carried } }) =>
    grasp === undefined || carried === null
      ? []
      : [Math.hypot(grasp.x - carried.x, grasp.z - carried.z)],
  );
}

describe.each(NETWORKS)("what the gravity mage holds, on %s", (_, delay, _mostMeters) => {
  test("is always in the hand, and flies away without a jump", () => {
    const room = new Room("ABCDEFGH");
    const page = new RemotePage(room, delay, QUIET_PLACE, "gravityMage");

    play(room, [{ page, commandAt: carryAround }], 7);

    // The first moments slide from where the server has it.
    const gaps = gapsToHand(page).slice(stepsIn(0.6));
    const places = page.pictures.flatMap(({ grasps }) => grasps.slice(0, 1));

    expect(gaps.length).toBeGreaterThan(stepsIn(2));
    expect(Math.max(...gaps)).toBeLessThan(0.05);
    expect(biggestStride(places)).toBeLessThan(HURL.metersPerSecond * STEP_SECONDS * 1.5);
    expect(landingsOf(page, "hurl") + landingsOf(page, "barrel")).toBe(1);
  });
});

describe("on any screen", () => {
  test.each([30, 60, 144])("somebody goes as far with %d frames per second", (frames) => {
    const lastOf = (rate: number): number =>
      Number(runOn(rate, 1, { first: EAST }).at(-1)?.player.x);

    // Two steps of the match, which may still be waiting for the next picture.
    expect(Math.abs(lastOf(frames) - lastOf(60))).toBeLessThan(0.22);
  });

  test("a fast one shows the body a little ahead in every picture", () => {
    const places = runOn(144, 1, { first: EAST }).map(({ player }) => player.x);
    const advances = places.slice(73).map((x, index) => x - Number(places[index + 72]));
    const usual = RUN_METERS_PER_SECOND / 144;

    expect(Math.min(...advances)).toBeGreaterThan(usual * 0.9);
    expect(Math.max(...advances)).toBeLessThan(usual * 1.1);
  });

  test("a slow one still shows every event of a dash, once", () => {
    const pictures = runOn(10, 1, { first: { ...STANDING, wants: ["dash"] }, later: STANDING });

    expect(pictures.flatMap(({ events }) => events).map(({ kind }) => kind)).toEqual([
      "started",
      "landed",
      "hit",
    ]);
  });

  test("an enemy moves a little in every picture, and never jumps", () => {
    const pictures = runOn(144, 5, {
      place: "bandstand",
      first: { ...STANDING, walk: { x: -1, z: 0 } },
    });
    const moves = pictures.slice(1).flatMap(({ enemies }, index) =>
      enemies.map(({ x, z, height }, place) => {
        const before = pictures[index]?.enemies[place];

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
});

test.each(NETWORKS)("a match alone, on %s, goes on from where the menu stopped it", (_, delay) => {
  const room = new Room("ABCDEFGH", { isAlone: true });
  const page = new RemotePage(room, delay, QUIET_PLACE);

  play(room, [{ page, commandAt: pace }], 3);
  play(room, [{ page, commandAt: stand }], 1);

  const before = page.pictures.at(-1);

  for (let step = 0; step < stepsIn(30); step += 1) {
    page.listen(); // nothing is drawn, and nothing is asked
    room.advance();
  }

  const stopped = page.pictures.length;

  play(room, [{ page, commandAt: pace }], 3);

  const places = page.pictures.slice(stopped).map(({ player }) => player);

  expect(places[0]?.x).toBeCloseTo(Number(before?.player.x), 1);
  expect(places[0]?.z).toBeCloseTo(Number(before?.player.z), 1);
  expect(biggestStride(places)).toBeLessThan(RUN_STRIDE * 1.5);
  expect(places.at(-1)).not.toMatchObject({ x: places[0]?.x });
});

test.each(NETWORKS)(
  "the axe and the bats of a maid, on %s, are the same for everybody",
  (_, delay) => {
    const room = new Room("ABCDEFGH");
    const ana = new RemotePage(room, delay, "ranch", "vampireMaid");
    const bia = new RemotePage(room, delay, "ranch");
    const together = (
      commandAt: (step: number) => Command,
    ): { page: RemotePage; commandAt: typeof commandAt }[] => [
      { page: ana, commandAt },
      { page: bia, commandAt: stand },
    ];

    play(room, together(stand), 1);
    play(room, together(pressAt("whirlwind", 0)), 2);
    play(room, together(pressAt("parry", 0)), 2);
    play(room, together(pressAt("dash", 0)), 2);

    const quiet = ana.pictures.length;

    play(room, together(pressAt("swing", 0)), 1);

    const own = ana.pictures.map(({ player }) => player);
    const seen = bia.pictures.flatMap(({ friends }) => friends);
    const axesOf = ({ pictures }: RemotePage): Set<string> =>
      new Set(pictures.flatMap(({ thrownAxes }) => thrownAxes.map(({ id }) => id)));
    const flocksOf = ({ pictures }: RemotePage): Set<string> =>
      new Set(pictures.flatMap(({ batFlocks }) => batFlocks.map(({ id }) => id)));

    for (const move of ["axeThrow", "batCall", "batPounce", "cleave"] as const) {
      expect(own.map(({ action }) => action.kind)).toContain(move);
      expect(seen.map(({ action }) => action.kind)).toContain(move);
    }

    expect(own.slice(quiet).some(({ action }) => action.kind === "cleave")).toBe(true);
    expect(axesOf(ana).size).toBe(1);
    expect(axesOf(bia).size).toBe(1);
    expect(flocksOf(ana).size).toBe(1);
    expect(flocksOf(bia).size).toBe(1);
    expect(biggestStride(own)).toBeLessThan(RUN_STRIDE * 4); // the pounce itself is faster than a run
    expect(hitsOf(ana)).not.toBeEmpty();
    expect(hitsOf(ana).length).toBe(hitsOf(bia).length);
  },
);

test.each(NETWORKS)(
  "the moons and the crystals of a mage, on %s, are the same for everybody",
  (_, delay) => {
    const room = new Room("ABCDEFGH");
    const ana = new RemotePage(room, delay, "ranch", "eclipseMage");
    const bia = new RemotePage(room, delay, "ranch");
    const playBoth = (commandAt: (step: number) => Command, seconds: number): void => {
      play(
        room,
        [
          { page: ana, commandAt },
          { page: bia, commandAt: stand },
        ],
        seconds,
      );
    };

    playBoth(stand, 1);
    playBoth(pressAt("whirlwind", 0), 1);
    playBoth(pressAt("dash", 0), 2);
    playBoth(pressAt("parry", 0), 1);
    playBoth(pressAt("swing", 0), 1);

    const own = ana.pictures.map(({ player }) => player);
    const seen = bia.pictures.flatMap(({ friends }) => friends);
    const fieldsOf = ({ pictures }: RemotePage): Set<string> =>
      new Set(pictures.flatMap(({ lunarFields }) => lunarFields.map(({ id }) => id)));
    const crystalsOf = ({ pictures }: RemotePage): Set<string> =>
      new Set(
        pictures.flatMap(({ arrows }) =>
          arrows.filter(({ kind }) => kind === "starCrystal").map(({ id }) => id),
        ),
      );

    for (const move of ["lunarSeal", "constellation", "umbralStep", "astralDart"] as const) {
      expect(own.map(({ action }) => action.kind)).toContain(move);
      expect(seen.map(({ action }) => action.kind)).toContain(move);
    }

    expect(fieldsOf(ana).size).toBe(1);
    expect(fieldsOf(bia).size).toBe(1);
    expect(crystalsOf(ana).size).toBe(5);
    expect(crystalsOf(bia).size).toBe(5);
  },
);
