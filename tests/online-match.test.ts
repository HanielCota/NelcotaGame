import { describe, expect, test } from "bun:test";

import { Room } from "../apps/server/src/rooms/room";
import { playLocalMatch } from "../apps/web/src/app/match/local-match";
import { OnlineMatch } from "../apps/web/src/app/match/online-match";
import type { ShownMatch } from "../apps/web/src/app/match/shown-match";
import {
  type Command,
  type HeroKind,
  ICE_VOLLEY,
  PLACES,
  RUN_METERS_PER_SECOND,
  STANDING,
  STEP_SECONDS,
  stepsIn,
  type StrikeKind,
  type Want,
} from "../packages/game/src/game";
import {
  type PageMessage,
  readPageMessage,
  readServerMessage,
} from "../packages/protocol/src/protocol";

/* The page and the server together, with a network that is slow and uneven but always the same. */

type Delay = (message: number) => number;

const FAST: Delay = () => 1;

/** Around 100 milliseconds in each way, sometimes much more. Nothing passes ahead of anything. */
const UNEVEN: Delay = (message) => 5 + ((message * 7) % 5) + (message % 40 === 0 ? 8 : 0);

/** Delivers each message some steps later, in the order in which they were sent. */
class Wire {
  private readonly delay: Delay;
  private readonly queue: { step: number; deliver: () => void }[] = [];
  private sent = 0;
  private now = 0;

  constructor(delay: Delay) {
    this.delay = delay;
  }

  carry(deliver: () => void): void {
    const last = this.queue.at(-1)?.step ?? 0;

    this.sent += 1;
    this.queue.push({ step: Math.max(this.now + this.delay(this.sent), last), deliver });
  }

  advance(): void {
    this.now += 1;

    while ((this.queue[0]?.step ?? Infinity) <= this.now) {
      this.queue.shift()?.deliver();
    }
  }
}

/** A page that plays in a room, through a wire. */
class RemotePage {
  match: OnlineMatch | null = null;
  readonly pictures: ShownMatch[] = [];
  private readonly wire: Wire;
  private readonly tell: (message: PageMessage) => void;
  private you = "";

  constructor(
    room: Room,
    delay: Delay,
    place: keyof typeof PLACES,
    hero: HeroKind = "swordswoman",
  ) {
    this.wire = new Wire(delay);

    const seat = room.enter(
      { place, hero, nickname: "Ana", player: "ana" },
      {
        send: (message) => {
          const text = JSON.stringify(message);

          this.wire.carry(() => {
            this.hear(text);
          });
        },
        close: () => undefined,
      },
    );

    if (seat === null) {
      throw new Error("The room is full.");
    }

    room.receive(seat, { kind: "start" }); // only the first one starts, and the others enter the match

    this.tell = (message) => {
      const received = readPageMessage(JSON.stringify(message));

      if (received === null || received.kind === "join" || received.kind === "rename") {
        throw new Error("The server would refuse this message.");
      }

      this.wire.carry(() => {
        room.receive(seat, received);
      });
    };
  }

  draw(command: Command): void {
    this.wire.advance();

    const picture = this.match?.advance(command, STEP_SECONDS);

    if (picture !== undefined) {
      this.pictures.push(picture);
    }
  }

  private hear(text: string): void {
    const message = readServerMessage(text);

    if (message?.kind === "welcome") {
      this.you = message.you;
    }

    if (message?.kind !== "state") {
      return;
    }

    if (this.match === null) {
      this.match = new OnlineMatch(message.state, this.you, this.tell);

      return;
    }

    this.match.receive(message.state);
  }
}

function play(
  room: Room,
  pages: readonly { page: RemotePage; commandAt: (step: number) => Command }[],
  seconds: number,
): void {
  for (let step = 0; step < stepsIn(seconds); step += 1) {
    for (const { page, commandAt } of pages) {
      page.draw(commandAt(step));
    }

    room.advance();
  }
}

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

const NETWORKS = [
  ["a fast network", FAST, 0.01],
  // A command that arrives too late turns the body a few steps after the hand did.
  ["a slow and uneven network", UNEVEN, 0.6],
] as const;

describe.each(NETWORKS)("the own body, on %s", (_, delay, mostMeters) => {
  test("answers in the next picture and never jumps", () => {
    const room = new Room("ABCDEFGH");
    const page = new RemotePage(room, delay, "crossroads");

    play(room, [{ page, commandAt: stand }], 1);

    const quiet = page.pictures.length;

    play(room, [{ page, commandAt: pace }], 6);

    const places = page.pictures.slice(quiet).map(({ player }) => player);

    expect(places[1]?.speed).toBeGreaterThan(0);
    expect(biggestStride(places)).toBeLessThan(RUN_STRIDE * 1.5);
  });

  test("is always where it would be without a network", () => {
    // At the ranch no enemy pushes anybody.
    const room = new Room("ABCDEFGH");
    const page = new RemotePage(room, delay, "ranch");
    const alone = playLocalMatch("ranch", "swordswoman");

    play(room, [{ page, commandAt: stand }], 1);

    const quiet = page.pictures.length;

    play(room, [{ page, commandAt: pace }], 6);

    const gaps = page.pictures.slice(quiet).map(({ player }, step) => {
      const { x, z } = alone.advance(pace(step), STEP_SECONDS).player;

      return Math.hypot(player.x - x, player.z - z);
    });
    expect(gaps).toHaveLength(stepsIn(6));
    expect(Math.max(...gaps)).toBeLessThan(mostMeters);
  });
});

describe.each(NETWORKS)("a friend, on %s", (_, delay, _mostMeters) => {
  test("is seen where they went, moving without jumps", () => {
    const room = new Room("ABCDEFGH");
    const ana = new RemotePage(room, delay, "crossroads");
    const bia = new RemotePage(room, delay, "crossroads");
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

test.each(NETWORKS)("a hunter, on %s, shoots each arrow once for everybody", (_, delay) => {
  const room = new Room("ABCDEFGH");
  const ana = new RemotePage(room, delay, "ranch", "hunter");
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
  play(room, together(pressAt("dash", 0)), 2);
  play(room, together(pressAt("parry", 0)), 1);

  const own = ana.pictures.slice(quiet).map(({ player }) => player);
  const seen = bia.pictures.flatMap(({ friends }) => friends);
  const arrowsOf = ({ pictures }: RemotePage): Set<string> =>
    new Set(pictures.flatMap(({ arrows }) => arrows.map(({ id, owner }) => `${id} ${owner}`)));

  expect(own.map(({ action }) => action.kind)).toContain("leapShot");
  expect(biggestStride(own)).toBeLessThan(RUN_STRIDE * 3); // the leap itself is faster than a run
  expect(seen.map(({ action }) => action.kind)).toContain("shot");
  expect(seen.every(({ hero }) => hero === "hunter")).toBe(true);
  expect(own.at(-1)?.quickSteps).toBeGreaterThan(0);
  expect(seen.at(-1)?.quickSteps).toBeGreaterThan(0);
  expect(arrowsOf(ana).size).toBe(2);
  expect(arrowsOf(bia).size).toBe(2);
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
    new Set(pictures.flatMap(({ arrowRains }) => arrowRains.map(({ id, kind }) => id + kind)));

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

test("traveling arrives at once, and the friend sees it without a slide over the map", () => {
  const room = new Room("ABCDEFGH");
  const ana = new RemotePage(room, UNEVEN, "ranch");
  const bia = new RemotePage(room, UNEVEN, "ranch");
  const both = [
    { page: ana, commandAt: stand },
    { page: bia, commandAt: stand },
  ];

  play(room, both, 1);
  ana.match?.travel("lagoon");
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
    page.draw({ ...STANDING, walk: { x: 0, z: 1 } });
  }

  const [last, before] = [page.pictures.at(-1), page.pictures.at(-30)];

  expect(last?.player.z).toBeLessThan(PLACES.crossroads.z + RUN_METERS_PER_SECOND * 1.2);
  expect(last?.player.z).toBe(Number(before?.player.z));
});
