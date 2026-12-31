import { expect, test } from "bun:test";

import { type Hope, placePlayer, PLACES } from "@nelcota/game";

import { ME, type ShownFriend, type ShownPlayer } from "./match/shown-match";
import { Spectator } from "./spectator";

const HOPE: Hope = {
  rebirthsLeft: 3,
  haul: null,
  vigil: null,
  canBossesHeal: false,
  isLost: false,
  losses: 0,
};
const DOWN = { kind: "fallen", steps: 0 } as const;

function bodyOf(seconds: number | null): ShownPlayer {
  const player = placePlayer(PLACES.ranch);

  return seconds === null
    ? { ...player, actionSeconds: 0, ailmentSeconds: 0 }
    : { ...player, action: DOWN, actionSeconds: seconds, ailmentSeconds: 0 };
}

/** Without seconds, they stand. With them, they fell so long ago. */
function friendOf(id: string, seconds: number | null = null, isAway = false): ShownFriend {
  return { ...bodyOf(seconds), id, nickname: id, isAway };
}

const FRIENDS = [friendOf("bia"), friendOf("caio"), friendOf("davi")];

/** Asks who is on the screen, many times. */
function createWatch(): (
  seconds: number | null,
  friends?: readonly ShownFriend[],
  walk?: number,
  hope?: Partial<Hope>,
) => string | null {
  const spectator = new Spectator();

  return (seconds, friends = FRIENDS, walk = 0, hope = {}) =>
    spectator.follow(
      { player: bodyOf(seconds), friends: [...friends], hope: { ...HOPE, ...hope } },
      walk,
    )?.id ?? null;
}

test("who stands sees themselves, and who fell first sees the own fall", () => {
  const watch = createWatch();

  expect(watch(null)).toBeNull();
  expect(watch(0.5)).toBeNull();
  expect(watch(2)).toBe("bia");
  expect(watch(null)).toBeNull();
});

test("who fell sees the cats take the body, and then the friends", () => {
  const watch = createWatch();

  expect(watch(3, FRIENDS, 0, { haul: { who: ME, steps: 100 } })).toBeNull();
  expect(watch(6)).toBe("bia");
});

test("who already watches somebody goes on when the cats come for the body", () => {
  const watch = createWatch();

  expect(watch(3, FRIENDS, 0, { haul: { who: "caio", steps: 100 } })).toBe("bia");
  expect(watch(5, FRIENDS, 0, { haul: { who: ME, steps: 1 } })).toBe("bia");
});

test("each press to a side changes the friend once, around the list", () => {
  const watch = createWatch();

  expect(watch(3)).toBe("bia");
  expect([1, 1, 0, 1, 0, 1].map((walk) => watch(3, FRIENDS, walk))).toEqual([
    "caio",
    "caio",
    "caio",
    "davi",
    "davi",
    "bia",
  ]);
  expect(watch(3)).toBe("bia");
  expect(watch(3, FRIENDS, -1)).toBe("davi");
});

test("who fell while walking keeps the first friend until they let go", () => {
  const watch = createWatch();

  expect(watch(null, FRIENDS, 1)).toBeNull();
  expect(watch(3, FRIENDS, 1)).toBe("bia");
  expect(watch(3, FRIENDS, 1)).toBe("bia");
});

test("the arrows of the page change the friend too", () => {
  const spectator = new Spectator();
  const match = { player: bodyOf(3), friends: FRIENDS, hope: HOPE };

  expect(spectator.follow(match, 0)?.id).toBe("bia");
  spectator.turn(-1);
  expect(spectator.follow(match, 0)?.id).toBe("davi");
});

test("a friend who falls stays for a moment, and then another one takes the place", () => {
  const watch = createWatch();
  const falling = (seconds: number): ShownFriend[] => [friendOf("bia", seconds), friendOf("caio")];

  expect(watch(3)).toBe("bia");
  expect(watch(3, falling(0.5))).toBe("bia");
  expect(watch(3, falling(2))).toBe("caio");
});

test("without anybody to watch, the own body is on the screen", () => {
  const watch = createWatch();

  expect(watch(3, [])).toBeNull();
  expect(watch(3, [friendOf("bia", 5), friendOf("caio", null, true)])).toBeNull();
});
