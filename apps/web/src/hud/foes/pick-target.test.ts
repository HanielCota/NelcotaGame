import { expect, test } from "bun:test";

import type { EnemyAction, MatchEvent, StrikeKind } from "@nelcota/game";

import { createTargetPicker } from "./pick-target";

const HERE = { x: 0, z: 0 };

function foe(id: string, x = 1, kind: "chase" | "gone" = "chase") {
  return { id, x, z: 0, action: { kind, steps: 0 } satisfies EnemyAction };
}

function hit(name: string, who = "me", strike: StrikeKind = "swing"): MatchEvent {
  return { kind: "hit", who, strike, foe: name, damage: 10, from: HERE, x: 1, z: 0 };
}

test("the target is the last enemy that this person hit, and stays without new blows", () => {
  const { pick } = createTargetPicker("me");
  const foes = [foe("a"), foe("b")];

  expect(pick([], foes, HERE)).toBeNull();
  expect(pick([hit("a"), hit("b")], foes, HERE)?.id).toBe("b");
  expect(pick([], foes, HERE)?.id).toBe("b");
});

test("the blows of other people and the ones on a dummy change nothing", () => {
  const { pick } = createTargetPicker("me");
  const foes = [foe("a"), foe("b")];

  pick([hit("a")], foes, HERE);

  expect(pick([hit("b", "friend"), hit("dummy-1")], foes, HERE)?.id).toBe("a");
});

test("a wound that still bleeds does not take the target from the last blow", () => {
  const { pick } = createTargetPicker("me");
  const foes = [foe("a"), foe("b")];

  pick([hit("a"), hit("b")], foes, HERE);

  expect(pick([hit("a", "me", "bleeding")], foes, HERE)?.id).toBe("b");
});

test("who died or stayed behind is not a target anymore, even when it comes back", () => {
  const { pick } = createTargetPicker("me");

  pick([hit("a")], [foe("a")], HERE);

  expect(pick([], [foe("a", 1, "gone")], HERE)).toBeNull();
  expect(pick([], [foe("a")], HERE)).toBeNull();

  pick([hit("a")], [foe("a")], HERE);

  expect(pick([], [foe("a", 30)], HERE)).toBeNull();
});

test("the target of a match does not go on to the next one, where the names are the same", () => {
  const { start, pick } = createTargetPicker("me");

  pick([hit("a")], [foe("a")], HERE);
  start();

  expect(pick([], [foe("a")], HERE)).toBeNull();
});
