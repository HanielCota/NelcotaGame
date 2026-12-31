import { expect, test } from "bun:test";

import { FINALE, stepsIn } from "@nelcota/game";

import { describeChestnuts } from "./chestnut-row";
import { describeFinale, momentOf, type SeenFinale } from "./finale-text";

function at(stage: SeenFinale["stage"], seconds: number): SeenFinale {
  return { stage, steps: stepsIn(seconds), seconds };
}

test("the altar asks for somebody, and then counts the chestnuts", () => {
  expect(describeFinale(at("altar", 0), 10.4)?.text).toBe(
    "Leve as castanhas ao meio da arena: 10 m",
  );
  expect(describeFinale(at("altar", FINALE.fitSeconds * 2 + 0.1), 0)?.text).toBe(
    "Castanhas no altar: 2 de 5",
  );
});

test("the fight has the words of any other fight", () => {
  expect(describeFinale(at("fight", 3), 10)).toBeNull();
});

test("nobody reads his name before his eyes are open", () => {
  expect(momentOf(at("waking", 1))).toBe("waking");
  expect(momentOf(at("waking", 4))).toBe("named");
  expect(momentOf(at("fight", 4))).toBe("fight");
});

test("the row says how many chestnuts the group has", () => {
  expect([0, 1, 5].map((held) => describeChestnuts(held, 5))).toEqual([
    "Nenhuma castanha de 5",
    "1 castanha de 5",
    "5 castanhas de 5",
  ]);
});
