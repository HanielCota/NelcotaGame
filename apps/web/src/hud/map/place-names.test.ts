import { expect, test } from "bun:test";

import { PLACES } from "@nelcota/game";

import { nameOfPlaceAt } from "./place-names";

test("each place has its name where people arrive, and around it", () => {
  expect(nameOfPlaceAt(PLACES.ranch)).toBe("Rancho");
  expect(nameOfPlaceAt({ x: PLACES.ranch.x + 8, z: PLACES.ranch.z })).toBe("Rancho");
  expect(nameOfPlaceAt(PLACES.stoneCircle)).toBe("Roda de Pedra");
});

test("between the places there is only the field", () => {
  expect(nameOfPlaceAt({ x: -40, z: 30 })).toBe("Campo aberto");
});
