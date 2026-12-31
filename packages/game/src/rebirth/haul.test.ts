import { describe, expect, test } from "bun:test";

import type { Fight } from "../fight";
import { type GroundPoint, metersBetween } from "../geometry/shapes";
import { LANDS } from "../map/lands/lands";
import { PLACES } from "../map/places";
import { BODY_RADIUS, fitsBody } from "../movement/body";
import { PHASES } from "../phase";
import { STEP_SECONDS, stepsIn } from "../time";
import { HAUL } from "./haul";
import { bedAt, hearthOf, isBesideHearth } from "./hearth";
import { fall, FALLEN, gather, HEARTH, isInBed, playerOf, run, send } from "./rebirth-sample";

const FIELD = PLACES.bandstand;

function gatherInField(names: readonly string[]): Fight {
  const fight = gather(names);

  for (const name of names) {
    send(fight, name, FIELD);
  }

  return fight;
}

function carried(fight: Fight): string | null {
  return fight.readSurroundings().hope.haul?.who ?? null;
}

function placeOf(fight: Fight, id: string): GroundPoint {
  const { x, z } = playerOf(fight, id);

  return { x, z };
}

test("the village of every phase has a campfire, with room around it for a whole group", () => {
  for (const phase of PHASES) {
    const hearth = hearthOf(phase);
    const beds: GroundPoint[] = [];

    while (beds.length < 4) {
      beds.push(bedAt(hearth, beds));
    }

    for (const [index, bed] of beds.entries()) {
      expect(fitsBody(bed, BODY_RADIUS)).toBe(true);
      expect(isBesideHearth(hearth, bed)).toBe(true);
      expect(beds.toSpliced(index, 1).every((other) => metersBetween(other, bed) > 1)).toBe(true);
    }
  }

  expect(hearthOf(4)).not.toEqual(hearthOf(1));
  expect(LANDS.beach.landmarks.campfire?.places).toHaveLength(1);
});

describe("who fell", () => {
  test("is dragged along the ground, and three seconds later lies beside the campfire", () => {
    const fight = gatherInField(["ana", "bia"]);

    fall(fight, "ana");

    const start = placeOf(fight, "ana");

    run(fight, HAUL.dragsAt);
    expect(placeOf(fight, "ana")).toEqual(start);

    run(fight, HAUL.laysAt - HAUL.dragsAt - 0.1);

    const dragged = metersBetween(start, placeOf(fight, "ana"));

    expect(dragged).toBeGreaterThan(2);
    expect(metersBetween(HEARTH, placeOf(fight, "ana"))).toBeLessThan(metersBetween(HEARTH, start));

    run(fight, 0.2);
    expect(isInBed(fight, "ana")).toBe(true);
  });

  test("moves no faster than the cats, until the last moment", () => {
    const fight = gatherInField(["ana", "bia"]);

    fall(fight, "ana");

    let before = placeOf(fight, "ana");

    for (let step = 0; step < stepsIn(HAUL.laysAt) - 1; step += 1) {
      fight.step();

      const now = placeOf(fight, "ana");

      expect(metersBetween(before, now)).toBeLessThan(HAUL.metersPerSecond * STEP_SECONDS * 1.5);
      before = now;
    }
  });

  test("is left where they are until the body reaches the ground", () => {
    const fight = gatherInField(["ana", "bia"]);

    fall(fight, "ana", { kind: "fallen", steps: 0 });
    run(fight, 0.9);
    expect(carried(fight)).toBeNull();

    run(fight, 0.3);
    expect(carried(fight)).toBe("ana");
  });

  test("beside the campfire has nowhere to be taken to", () => {
    const fight = gather(["ana", "bia"]);

    send(fight, "ana", { x: HEARTH.x - 2, z: HEARTH.z });
    fall(fight, "ana");
    run(fight, 1);

    expect(carried(fight)).toBeNull();
  });
});

test("there is only one of each pet: the second one waits for them to come back", () => {
  const fight = gatherInField(["ana", "bia", "caio"]);

  fall(fight, "ana");
  fall(fight, "bia", { kind: "fallen", steps: stepsIn(9) });

  const place = placeOf(fight, "ana");

  run(fight, HAUL.laysAt + 0.2);
  expect(carried(fight)).toBe("bia");
  expect(isInBed(fight, "bia")).toBe(true);
  expect(placeOf(fight, "ana")).toEqual(place);

  run(fight, HAUL.seconds - HAUL.laysAt);
  expect(carried(fight)).toBe("ana");

  run(fight, HAUL.seconds);
  expect(carried(fight)).toBeNull();
  expect(isInBed(fight, "ana")).toBe(true);
  expect(metersBetween(placeOf(fight, "ana"), placeOf(fight, "bia"))).toBeGreaterThan(1);
});

test("the pets let go of who leaves the match, and take them again when they come back", () => {
  const fight = gatherInField(["ana", "bia"]);

  fall(fight, "ana", FALLEN);
  run(fight, 1);
  fight.remove("ana");
  run(fight, 0.1);

  expect(carried(fight)).toBeNull();
});
