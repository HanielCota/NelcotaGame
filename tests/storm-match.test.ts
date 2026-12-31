import { describe, expect, test } from "bun:test";

import { Room } from "../apps/server/src/rooms/room";
import { lookAround } from "../apps/server/src/rooms/sight";
import { playerOf, stand } from "../packages/game/src/combat/eclipse/test-mage";
import { FULL, meetRaizen } from "../packages/game/src/combat/storm/test-raizen";
import {
  type Command,
  createMatch,
  isAscended,
  NO_KIT,
  PLACES,
  type Player,
  STANDING,
  stepsIn,
  type Want,
} from "../packages/game/src/game";
import { type MatchState, readServerMessage } from "../packages/protocol/src/protocol";
import { NETWORKS, play, RemotePage } from "./remote-page";

const PEOPLE = ["ana", "bia"].map((id) => ({ id, nickname: id, isAway: false }));

/** Everything that he has, before the supreme form and in it, down to the last blow. */
const PLAN: readonly (readonly [seconds: number, want: Want])[] = [
  [0, "whirlwind"],
  [0.6, "dash"],
  [2.8, "parry"],
  [3, "dash"],
  [3.7, "dodge"],
  [4.2, "swing"],
  [4.6, "swing"],
  [5, "swing"],
  [5.4, "swing"],
  [6.2, "form"],
  [7.4, "skySword"],
  [9, "whirlwind"],
  [9.6, "parry"],
  [10, "swing"],
  [10.5, "dash"],
  [10.8, "dash"],
  [11.6, "dodge"],
  [12.6, "form"],
  [14.6, "skySword"],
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
  const fight = meetRaizen([stand(3), stand(5, {}, 1, "enemy-1")], FULL);
  const { x, z } = stand(3);

  fight.enter("bia", "stoneCircle", { hero: "swordswoman", ...NO_KIT });

  const match = {
    ...createMatch(),
    findBody: fight.readBody.bind(fight),
    findPlayer: (id: string) => fight.players.get(id),
    readSurroundings: () => fight.readSurroundings(),
  };

  return Array.from({ length: stepsIn(18) }, (_, step) => {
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

test("everything that Raizen does gets to his page and to the page of a friend", () => {
  const seen = playPlan();
  const own = seen.map(({ own: { player } }) => player);
  const friends = seen.map(({ friend }) => friend.friends[0]);

  expect(own.map(({ storm, action }) => ({ storm, action }))).toEqual(
    seen.map(({ real: { storm, action } }) => ({ storm, action })),
  );
  expect(friends.map((friend) => friend?.action)).toEqual(seen.map(({ real }) => real.action));
  expect(friends.map((friend) => friend?.storm?.marks.map(({ id, foe }) => [id, foe]))).toEqual(
    seen.map(({ real }) => real.storm?.marks.map(({ id, foe }) => [id, foe])),
  );
  expect(new Set(own.map(isAscended))).toEqual(new Set([true, false]));
  expect(strikesOf(seen.map(({ own: state }) => state))).toEqual(
    [
      "absoluteJump",
      "goldenCut",
      "greatTop",
      "heavyTop",
      "judgement",
      "judgementCut",
      "markJump",
      "markedDagger",
      "massacre",
      "stormBurst",
      "stormCut",
      "stormExecution",
      "stormFinish",
      "stormReturn",
    ].toSorted(),
  );
});

/** A fixed aim. Nobody attacks at the ranch, so only the network could make a difference. */
const AWAY = { x: PLACES.ranch.x, z: PLACES.ranch.z - 30 };

/** A dagger, a jump to it while it flies, a cut, and the way back, all of them while he walks. */
function danceWithDaggers(step: number): Command {
  const wants: Partial<Record<number, Want>> = {
    [stepsIn(1)]: "whirlwind",
    [stepsIn(1.3)]: "parry",
    [stepsIn(1.8)]: "swing",
    [stepsIn(2.4)]: "dodge",
    [stepsIn(3.4)]: "dash",
    [stepsIn(4.6)]: "dash",
  };
  const want = wants[step];

  return {
    ...STANDING,
    walk: { x: Math.sin(step / 40), z: Math.cos(step / 55) * 0.4 },
    target: AWAY,
    wants: want === undefined ? [] : [want],
  };
}

const stay = (): Command => STANDING;

describe.each(NETWORKS)("the runner of the storm, on %s", (_, delay, mostMeters) => {
  test("throws, jumps and returns in his page as he would without a network", () => {
    const room = new Room("ABCDEFGH");
    const page = new RemotePage(room, delay, "ranch", "stormRunner");
    const alone = createMatch();

    alone.join("ana", "ranch", "stormRunner");
    play(room, [{ page, commandAt: stay }], 1);

    const quiet = page.pictures.length;

    play(room, [{ page, commandAt: danceWithDaggers }], 6);

    const pictures = page.pictures.slice(quiet);
    const gaps = pictures.map(({ player }, step) => {
      const own = alone.findPlayer("ana");

      alone.command("ana", danceWithDaggers(step));
      alone.step();

      return Math.hypot(player.x - Number(own?.x), player.z - Number(own?.z));
    });

    // In the step of a jump, one of them is still on the other side of it.
    expect(gaps.filter((gap) => gap >= mostMeters).length).toBeLessThan(6);
    expect(new Set(pictures.map(({ player }) => player.action.kind))).toEqual(
      new Set([
        "free",
        "daggerThrow",
        "markJump",
        "stormCut",
        "stormReturn",
        "topCall",
        "thunderTop",
      ]),
    );
  });
});
