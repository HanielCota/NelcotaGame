import { describe, expect, test } from "bun:test";

import { MAX_CONTACTS, readContactsNews, readContactsRequest } from "./protocol";

const BIA = { id: "b1", name: "Bia", username: "bia", state: "online" };

function tell(count: number, changes: object = {}): string {
  const contacts = Array.from({ length: count }, (_, index) => ({
    ...BIA,
    id: `b${index}`,
    ...changes,
  }));

  return JSON.stringify({ kind: "contacts", contacts });
}

describe("what a page asks about friends", () => {
  test.each([
    { kind: "add", username: "bia" },
    { kind: "accept", who: "b1" },
    { kind: "remove", who: "b1" },
    { kind: "invite", who: "b1" },
    { kind: "dismiss", who: "b1" },
    { kind: "rename" },
  ])("%j is accepted", (request) => {
    expect(readContactsRequest(JSON.stringify(request))).toHaveProperty("kind", request.kind);
  });

  test.each([
    ["an empty username", { kind: "add", username: "" }],
    ["a username too long", { kind: "add", username: "a".repeat(31) }],
    ["a username with a tag", { kind: "add", username: "<b>bia</b>" }],
    ["nobody", { kind: "accept" }],
    ["an empty id", { kind: "remove", who: "" }],
    ["a room chosen by the page", { kind: "invite", who: "b1", room: "ABCDEFGH" }],
    ["somebody else as who asks", { kind: "add", username: "bia", from: "c1" }],
    ["something unknown", { kind: "ban", who: "b1" }],
  ])("refuses %s", (_, request) => {
    expect(readContactsRequest(JSON.stringify(request))).toBeNull();
  });

  test("refuses what is not JSON or is too big", () => {
    expect(readContactsRequest("{")).toBeNull();
    expect(readContactsRequest(`{"kind":"rename"}${" ".repeat(600)}`)).toBeNull();
  });
});

describe("what the server tells about friends", () => {
  test("is a list from empty to full, and never more", () => {
    expect(readContactsNews(tell(0))).toEqual({ kind: "contacts", contacts: [] });
    expect(readContactsNews(tell(MAX_CONTACTS))).not.toBeNull();
    expect(readContactsNews(tell(MAX_CONTACTS + 1))).toBeNull();
  });

  test("fits in one message even when every name is as long as it can be", () => {
    const longest = {
      id: "x".repeat(32),
      name: "\u00c3".repeat(14),
      username: "w".repeat(14),
      state: "gathering",
    };

    expect(readContactsNews(tell(MAX_CONTACTS, longest))).not.toBeNull();
  });

  test("has a room that exists as a code, and a known problem", () => {
    const tellCall = (room: string): string =>
      JSON.stringify({ kind: "calls", calls: [{ from: "b1", room }] });

    expect(readContactsNews(tellCall("ABCDEFGH"))).not.toBeNull();
    expect(readContactsNews(tellCall("../x"))).toBeNull();
    expect(readContactsNews(JSON.stringify({ kind: "answered", problem: null }))).not.toBeNull();
    expect(readContactsNews(JSON.stringify({ kind: "answered", problem: "no" }))).toBeNull();
    expect(readContactsNews(tell(1, { state: "sleeping" }))).toBeNull();
  });
});
