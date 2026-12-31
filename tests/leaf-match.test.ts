import { describe, expect, test } from "bun:test";

import { Room } from "../apps/server/src/rooms/room";
import { lookAround } from "../apps/server/src/rooms/sight";
import { playerOf, stand } from "../packages/game/src/combat/eclipse/test-mage";
import { FULL, meetCaetano } from "../packages/game/src/combat/leaves/test-caetano";
import {
  type Command,
  createMatch,
  NO_KIT,
  type Player,
  STANDING,
  stepsIn,
  type Want,
} from "../packages/game/src/game";
import { type MatchState, readServerMessage } from "../packages/protocol/src/protocol";
import { NETWORKS, play, RemotePage } from "./remote-page";

const PEOPLE = ["ana", "bia"].map((id) => ({ id, nickname: id, isAway: false }));

/** From the katana to the last cut, and then through the arena, each one with everything that it has. */
const PLAN: readonly (readonly [seconds: number, want: Want])[] = [
  [0, "swing"],
  [0.4, "swing"],
  [0.8, "swing"],
  [1.2, "swing"],
  [2, "whirlwind"],
  [2.7, "dash"],
  [3.4, "parry"],
  [3.8, "dodge"],
  [4.6, "form"],
  [5.4, "swing"],
  [6, "whirlwind"],
  [6.8, "whirlwind"],
  [7.2, "dash"],
  [8, "dodge"],
  [8.8, "skySword"],
  [10.9, "swing"],
  [11.5, "whirlwind"],
  [12.3, "whirlwind"],
  [12.7, "dash"],
  [13.6, "parry"],
  [14.5, "dodge"],
  [15.3, "form"],
  [16.6, "swing"],
  [17.2, "whirlwind"],
  [17.9, "dash"],
  [18.7, "parry"],
  [19.2, "form"],
  [21.2, "swing"],
];

/** What the page of somebody reads of a state that the server sent. */
function readState(state: ReturnType<typeof lookAround>): MatchState {
  const message = readServerMessage(JSON.stringify({ kind: "state", state }));

  if (message?.kind !== "state") {
    throw new Error(`The page would refuse: ${JSON.stringify(state)}`);
  }

  return message.state;
}

interface Seen {
  /** He, as the server has him. */
  readonly real: Player;
  readonly own: MatchState;
  readonly friend: MatchState;
}

/** The whole plan, step by step, as both pages see it. */
function playPlan(): Seen[] {
  const fight = meetCaetano([stand(3), stand(5, {}, 1, "enemy-1")], FULL);
  const { x, z } = stand(3);

  fight.enter("bia", "stoneCircle", { hero: "swordswoman", ...NO_KIT });

  const match = {
    ...createMatch(),
    findBody: fight.readBody.bind(fight),
    findPlayer: (id: string) => fight.players.get(id),
    readSurroundings: () => fight.readSurroundings(),
  };

  return Array.from({ length: stepsIn(22) }, (_, step) => {
    const wants = PLAN.filter(([seconds]) => stepsIn(seconds) === step).map(([, want]) => want);

    fight.wish("ana", { ...STANDING, target: { x, z }, wants });

    const now = { step, done: 0, early: 0, events: fight.step() };

    return {
      real: playerOf(fight),
      own: readState(lookAround(match, "ana", PEOPLE, now)),
      friend: readState(lookAround(match, "bia", PEOPLE, now)),
    };
  });
}

function strikesOf(states: readonly MatchState[]): string[] {
  const strikes = states
    .flatMap(({ events }) => events)
    .flatMap((event) => (event.kind === "landed" && event.who === "ana" ? [event.strike] : []));

  return [...new Set<string>(strikes)].toSorted();
}

test("everything that Caetano does gets to his page and to the page of a friend", () => {
  const seen = playPlan();
  const real = seen.map(({ real: { form, action } }) => ({ form, action }));

  expect(seen.map(({ own: { player } }) => ({ form: player.form, action: player.action }))).toEqual(
    real,
  );
  expect(
    seen.map(({ friend: { friends } }) => ({
      form: friends[0]?.form,
      action: friends[0]?.action,
    })),
  ).toEqual(real);
  expect(new Set(seen.map(({ own }) => own.player.form?.stage))).toEqual(
    new Set(["katana", "leaves", "garden", "arena"]),
  );
  expect(seen.some(({ friend }) => friend.leafSpheres.length > 0)).toBe(true);
  expect(strikesOf(seen.map(({ own }) => own))).toEqual(
    [
      "nobleCut",
      "nobleFinish",
      "whiteRay",
      "lightPrison",
      "leafWave",
      "leafSwarm",
      "celestialBlast",
      "seaWave",
      "leafStorm",
      "extermination",
      "execution",
      "floatingBlade",
      "conjuredCut",
      "crucifixion",
      "sentence",
    ].toSorted(),
  );
});

function pace(step: number): Command {
  return { ...STANDING, walk: { x: Math.sin(step / 40), z: Math.cos(step / 55) * 0.4 } };
}

const stay = (): Command => STANDING;

/** One fast step, the leaves out and back, and a roll in the middle of them. */
function danceWithLeaves(step: number): Command {
  const wants: Partial<Record<number, Want>> = {
    [stepsIn(1)]: "parry",
    [stepsIn(1.6)]: "form",
    [stepsIn(2.6)]: "whirlwind",
    [stepsIn(3.6)]: "whirlwind",
    [stepsIn(4.2)]: "dodge",
  };
  const want = wants[step];

  return { ...pace(step), wants: want === undefined ? [] : [want] };
}

describe.each(NETWORKS)("the swordsman of the leaves, on %s", (_, delay, mostMeters) => {
  test("steps, changes and rolls in his page as he would without a network", () => {
    const room = new Room("ABCDEFGH");
    const page = new RemotePage(room, delay, "bandstand", "leafSwordsman");
    const alone = createMatch();

    alone.join("ana", "bandstand", "leafSwordsman");
    play(room, [{ page, commandAt: stay }], 1);

    const quiet = page.pictures.length;

    play(room, [{ page, commandAt: danceWithLeaves }], 6);

    const pictures = page.pictures.slice(quiet);
    const gaps = pictures.map(({ player }, step) => {
      const own = alone.findPlayer("ana");

      alone.command("ana", danceWithLeaves(step));
      alone.step();

      return Math.hypot(player.x - Number(own?.x), player.z - Number(own?.z));
    });

    expect(Math.max(...gaps)).toBeLessThan(mostMeters);
    expect(new Set(pictures.map(({ player }) => player.form?.stage))).toEqual(
      new Set(["katana", "leaves"]),
    );
    expect(pictures.some(({ player }) => player.barrier !== null)).toBe(true);
  });
});
