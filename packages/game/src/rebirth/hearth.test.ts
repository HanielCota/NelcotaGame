import { expect, test } from "bun:test";

import type { Fight } from "../fight";
import { pointAhead } from "../geometry/shapes";
import { PLACES } from "../map/places";
import { stepsIn } from "../time";
import { HAUL } from "./haul";
import { REBIRTH } from "./hearth";
import { beCarried, fall, gather, isInBed, playerOf, run, send, whoRose } from "./rebirth-sample";

/** Puts one beside the body of the other. */
function stay(fight: Fight, id: string, fallen: string, meters = 1): void {
  send(fight, id, pointAhead(playerOf(fight, fallen), 0, meters));
}

function gatherAround(names: readonly string[]): Fight {
  const fight = gather(names);

  for (const name of names) {
    send(fight, name, PLACES.bandstand);
  }

  return fight;
}

test("who fell stands right there after a friend stays beside them for five seconds", () => {
  const fight = gatherAround(["ana", "bia"]);

  beCarried(fight);
  expect(isInBed(fight, "ana")).toBe(true);

  const { x, z } = playerOf(fight, "ana");

  stay(fight, "bia", "ana");

  expect(whoRose(run(fight, REBIRTH.vigilSeconds - 0.1))).toEqual([]);
  expect(whoRose(run(fight, 0.2))).toEqual(["ana"]);
  expect(playerOf(fight, "ana")).toMatchObject({ x, z, health: 90, action: { kind: "free" } });
  expect(fight.readSurroundings().hope).toMatchObject({ rebirthsLeft: 2, vigil: null });
});

test("nobody stands while the cats still carry them, even with a friend beside the body", () => {
  const fight = gatherAround(["ana", "bia"]);

  fall(fight, "ana");
  stay(fight, "bia", "ana");
  run(fight, HAUL.dragsAt + 0.1);

  expect(fight.readSurroundings().hope.vigil).toBeNull();
});

test("a friend out of reach brings nobody back, and leaving starts the time again", () => {
  const fight = gatherAround(["ana", "bia"]);

  beCarried(fight);
  stay(fight, "bia", "ana", REBIRTH.reach + 0.1);
  expect(whoRose(run(fight, REBIRTH.vigilSeconds + 1))).toEqual([]);

  stay(fight, "bia", "ana");
  run(fight, REBIRTH.vigilSeconds - 1);
  send(fight, "bia", PLACES.crossroads);
  run(fight, 0.1);
  stay(fight, "bia", "ana");
  expect(whoRose(run(fight, REBIRTH.vigilSeconds - 0.1))).toEqual([]);
});

test("losing health starts the time again for who lost it", () => {
  const fight = gatherAround(["ana", "bia"]);

  beCarried(fight);
  stay(fight, "bia", "ana");
  run(fight, 1);
  expect(fight.readSurroundings().hope.vigil).toEqual({ who: "ana", steps: stepsIn(1) });

  fight.place("bia", {
    ...playerOf(fight, "bia"),
    ailment: { kind: "poisoned", steps: 0 },
  });

  const steps = Array.from({ length: stepsIn(3) }, () => ({
    kinds: fight.step().map(({ kind }) => kind),
    vigil: fight.readSurroundings().hope.vigil,
  }));
  const blow = steps.findIndex(({ kinds }) => kinds.includes("drained"));

  expect(steps[blow]?.vigil).toBeNull();
  expect(steps[blow + 1]?.vigil?.steps).toBe(1);
});

test("one friend helps one at a time, who fell first before the others", () => {
  const fight = gatherAround(["ana", "bia", "caio"]);

  fall(fight, "ana", { kind: "fallen", steps: stepsIn(2) });
  fall(fight, "bia", { kind: "fallen", steps: stepsIn(9) });
  run(fight, HAUL.seconds * 2 + 0.1);

  // Right between both beds, and so within reach of the two.
  const [ana, bia] = [playerOf(fight, "ana"), playerOf(fight, "bia")];

  fight.place("ana", { ...ana, x: bia.x, z: bia.z + 1.2 });
  stay(fight, "caio", "bia");

  expect(whoRose(run(fight, REBIRTH.vigilSeconds + 0.1))).toEqual(["bia"]);
  send(fight, "bia", PLACES.crossroads);
  expect(whoRose(run(fight, REBIRTH.vigilSeconds + 0.1))).toEqual(["ana"]);
});

test("two friends help two at the same time", () => {
  const fight = gatherAround(["ana", "bia", "caio", "davi"]);

  fall(fight, "ana");
  fall(fight, "bia");
  run(fight, HAUL.seconds * 2 + 0.1);
  send(fight, "caio", playerOf(fight, "ana"));
  send(fight, "davi", playerOf(fight, "bia"));

  expect(whoRose(run(fight, REBIRTH.vigilSeconds + 0.1)).toSorted()).toEqual(["ana", "bia"]);
  expect(fight.readSurroundings().hope.rebirthsLeft).toBe(1);
});

test("the three rebirths are of everybody, and after them nobody comes back", () => {
  const fight = gatherAround(["ana", "bia"]);

  for (const health of [90, 80, 70]) {
    beCarried(fight);
    stay(fight, "bia", "ana");
    run(fight, REBIRTH.vigilSeconds + 0.1);
    expect(playerOf(fight, "ana").health).toBe(health);
  }

  beCarried(fight);
  stay(fight, "bia", "ana");
  expect(whoRose(run(fight, REBIRTH.vigilSeconds * 2))).toEqual([]);
  expect(fight.readSurroundings().hope.rebirthsLeft).toBe(0);
});

test("who falls for the first time in the third rebirth of the group comes back with 90", () => {
  const fight = gatherAround(["ana", "bia"]);

  for (const _ of [1, 2]) {
    beCarried(fight);
    stay(fight, "bia", "ana");
    run(fight, REBIRTH.vigilSeconds + 0.1);
  }

  beCarried(fight, "bia");
  stay(fight, "ana", "bia");
  run(fight, REBIRTH.vigilSeconds + 0.1);

  expect(playerOf(fight, "bia").health).toBe(90);
  expect(playerOf(fight, "ana").rebirths).toBe(2);
});

test("when the last friend leaves, who is on the ground stands alone beside the fire", () => {
  const fight = gatherAround(["ana", "bia"]);

  beCarried(fight);
  fight.remove("bia");

  expect(whoRose(run(fight, 0.1))).toEqual(["ana"]);
});
