import { expect, test } from "bun:test";

import { JUDGEMENT, metersBetween } from "@nelcota/game";

import { daggerPlace } from "./falling-daggers";

const TARGET = { x: 4, z: -7 };

test("the thirty daggers fall inside of what the last blow reaches, each one in its own place", () => {
  const places = Array.from({ length: JUDGEMENT.daggers }, (_, dagger) =>
    daggerPlace(TARGET, dagger),
  );
  const away = places.map((place) => metersBetween(TARGET, place));
  const closest = places.map((place) =>
    Math.min(
      ...places.filter((other) => other !== place).map((other) => metersBetween(place, other)),
    ),
  );

  expect(Math.max(...away)).toBeLessThan(JUDGEMENT.reach);
  expect(Math.max(...away)).toBeGreaterThan(JUDGEMENT.reach * 0.8);
  expect(Math.min(...closest)).toBeGreaterThan(1);
});
