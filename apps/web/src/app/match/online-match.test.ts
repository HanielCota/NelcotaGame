import { expect, test } from "bun:test";

import { createMatch, type MatchEvent, STANDING } from "@nelcota/game";
import { type MatchState, STEPS_PER_STATE } from "@nelcota/protocol";

import { OnlineMatch } from "./online-match";

const MINUTES_AWAY = 10;
const STATES_PER_SECOND = 20;

function stateAt(step: number, events: readonly MatchEvent[]): MatchState {
  const match = createMatch();

  match.join("ana", "ranch", "swordswoman");

  const player = match.findPlayer("ana");

  if (player === undefined) {
    throw new Error("Ana is not in the match");
  }

  return {
    ...match.readSurroundings(),
    step,
    done: 0,
    early: 0,
    player,
    presses: [],
    friends: [],
    dummies: [],
    enemies: [],
    events,
  };
}

function healedAt(step: number): MatchEvent {
  return { kind: "healed", who: "ana", health: step, x: 0, z: 0 };
}

function open(): OnlineMatch {
  return new OnlineMatch(stateAt(0, []), { you: "ana", isShared: true }, () => undefined);
}

test("who comes back to a hidden page does not see everything that happened to them at once", () => {
  const match = open();
  const state = stateAt(0, []);
  const states = MINUTES_AWAY * 60 * STATES_PER_SECOND;

  // A hidden page draws nothing, and the states go on arriving.
  for (let index = 1; index <= states; index += 1) {
    const step = index * STEPS_PER_STATE;

    match.receive({ ...state, step, events: [healedAt(step)] });
  }

  const { events } = match.advance(STANDING, 0.1);

  expect(events.length).toBeLessThanOrEqual(2 * STATES_PER_SECOND);
  expect(events.at(-1)).toMatchObject({ health: states * STEPS_PER_STATE });
});

test("a slow picture still shows each event of the own body once", () => {
  const match = open();
  const state = stateAt(0, []);

  match.receive({ ...state, step: 3, events: [healedAt(1), healedAt(2)] });
  match.receive({ ...state, step: 6, events: [healedAt(5)] });

  expect(match.advance(STANDING, 0.1).events).toHaveLength(3);
  expect(match.advance(STANDING, 0.1).events).toHaveLength(0);
});
