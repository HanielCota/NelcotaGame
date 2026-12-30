import { expect, test } from "bun:test";

import {
  countPresent,
  describeAsking,
  describeContact,
  type ShownContact,
  sortContacts,
} from "./contact-text";

function createContact(name: string, changes: Partial<ShownContact> = {}): ShownContact {
  const username = name.toLowerCase();

  return { id: username, name, username, state: "online", isCalling: false, ...changes };
}

test("who calls or asks comes first, then who can play, and each group follows the alphabet", () => {
  const contacts = [
    createContact("Davi", { state: "offline" }),
    createContact("Érica"),
    createContact("Zeca"),
    createContact("Fábio"),
    createContact("Gil", { state: "asked" }),
    createContact("Hugo", { state: "asking" }),
    createContact("Yara", { state: "playing", isCalling: true }),
  ];

  expect(sortContacts(contacts).map(({ name }) => name)).toEqual([
    "Yara",
    "Hugo",
    "Érica",
    "Fábio",
    "Zeca",
    "Gil",
    "Davi",
  ]);
});

test("a call matters more than where the friend is", () => {
  expect(describeContact(createContact("Bia", { state: "gathering" }))).toBe("em uma sala");
  expect(describeContact(createContact("Bia", { state: "gathering", isCalling: true }))).toBe(
    "chamou você para jogar",
  );
});

test.each([
  [0, ""],
  [1, "1 pedido de amizade"],
  [2, "2 pedidos de amizade"],
])("%d people who ask are told as %j", (count, text) => {
  expect(describeAsking(count)).toBe(text);
});

test("only who has the game open now counts as present", () => {
  expect(countPresent([])).toBe(0);
  expect(
    countPresent([
      createContact("Ana", { state: "asking" }),
      createContact("Bia", { state: "online" }),
      createContact("Caio", { state: "gathering" }),
      createContact("Davi", { state: "playing" }),
      createContact("Edu", { state: "offline" }),
    ]),
  ).toBe(3);
});
