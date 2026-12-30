import { expect, test } from "bun:test";

import { createMatch, type Heart, type MatchEvent, PLACES } from "@nelcota/game";
import { readServerMessage } from "@nelcota/protocol";

import { lookAround } from "./sight";

test("a page accepts the hearts that are near and what one of them gave", () => {
  const match = createMatch();
  const here = PLACES.ranch;
  const near: Heart = { id: "skill-1", x: here.x + 3, z: here.z, steps: 12 };
  const far: Heart = { id: "skill-2", x: here.x, z: here.z - 60, steps: 12 };
  const healed: MatchEvent = { kind: "healed", who: "ana", health: 12.5, ...here };

  match.join("ana", "ranch", "iceArcher");

  const state = lookAround(
    {
      ...match,
      readSurroundings: () => ({ ...match.readSurroundings(), hearts: [near, far] }),
    },
    "ana",
    [],
    { step: 1, done: 0, early: 0, events: [healed] },
  );

  expect(state).toMatchObject({ hearts: [near], events: [healed] });
  expect(readServerMessage(JSON.stringify({ kind: "state", state }))).toMatchObject({
    state: { hearts: [near], events: [healed] },
  });
});
