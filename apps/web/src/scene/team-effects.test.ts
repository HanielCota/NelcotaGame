import { expect, test } from "bun:test";

import type { MatchEvent } from "@nelcota/game";

import { onlyMine } from "./team-effects";

const HERE = { x: 0, z: 0 };

const NOTHING = {
  whirlwinds: [],
  fallingSwords: [],
  arrows: [],
  arrowRains: [],
  lunarFields: [],
  umbralRifts: [],
  lavaMeteors: [],
  leafSpheres: [],
  butterflies: [],
  cocoons: [],
  paperClones: [],
  paperBombs: [],
  paperOceans: [],
  events: [],
};

const MINE = { ...HERE, id: "1", owner: "ana", seconds: 0 };
const THEIRS = { ...HERE, id: "2", owner: "bia", seconds: 0 };

test("the skills of the friends are gone, and the ones of this person stay", () => {
  const called = [THEIRS, MINE];

  expect(
    onlyMine({ ...NOTHING, whirlwinds: called, fallingSwords: called, arrowRains: called }, "ana"),
  ).toEqual({ ...NOTHING, whirlwinds: [MINE], fallingSwords: [MINE], arrowRains: [MINE] });
});

test.each<[string, MatchEvent, number]>([
  ["a friend is cured", { ...HERE, kind: "healed", who: "bia", health: 5 }, 0],
  ["this person is cured", { ...HERE, kind: "healed", who: "ana", health: 5 }, 1],
  ["a friend starts a move", { ...HERE, kind: "started", who: "bia", move: "dash" }, 0],
  ["a friend is hurt", { ...HERE, kind: "hurt", who: "bia", damage: 5 }, 1],
  ["a friend falls", { ...HERE, kind: "fell", who: "bia" }, 1],
  ["a friend rises", { ...HERE, kind: "rose", who: "bia" }, 1],
  ["it belongs to nobody", { ...HERE, kind: "sunFilled" }, 1],
])("when %s, %p is shown %d times", (_, event, times) => {
  expect(onlyMine({ ...NOTHING, events: [event] }, "ana").events).toHaveLength(times);
});
