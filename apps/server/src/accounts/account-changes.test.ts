import { afterEach, beforeEach, describe, expect, test } from "bun:test";

import { MAX_NICKNAME, MAX_PASSWORD, MIN_PASSWORD } from "@nelcota/protocol";

import * as tables from "./tables";
import {
  newAccount,
  PASSWORD,
  readSession,
  signUp,
  startTestServer,
  type TestServer,
  TestVisitor,
} from "./test-accounts";

const NEW_PASSWORD = "manga-verde-77";
const WRONG = { password: "not-the-password" };

let server: TestServer;

beforeEach(() => {
  server = startTestServer();
});

afterEach(async () => {
  await server.stop();
});

async function signIn(username: string, password = PASSWORD): Promise<TestVisitor> {
  const visitor = new TestVisitor(server);

  await visitor.ask("/sign-in/username", { username, password });

  return visitor;
}

describe("the owner of an account", () => {
  test("changes the name that the friends see, and still signs in with the username", async () => {
    const ana = await signUp(server);
    const answer = await ana.ask("/update-user", { name: "  Ana  Clara " });

    expect(answer.status).toBe(200);
    expect(await readSession(await signIn("ana"))).toMatchObject({
      user: { name: "Ana Clara", username: "ana" },
    });
  });

  test("changes the username, which is then free for somebody else", async () => {
    const ana = await signUp(server);
    const answer = await ana.ask("/update-user", { username: "Clara", password: PASSWORD });

    expect(answer.status).toBe(200);
    expect(await readSession(await signIn("clara"))).toMatchObject({ user: { name: "Ana" } });
    expect(await readSession(await signIn("ana"))).toBeNull();

    const other = { ...newAccount("Ana"), email: "other@example.com" };

    expect((await new TestVisitor(server).ask("/sign-up/email", other)).status).toBe(200);
  });

  test("changes the email", async () => {
    const ana = await signUp(server);
    const answer = await ana.ask("/change-email", {
      newEmail: "Clara@example.com",
      password: PASSWORD,
    });

    expect(answer.status).toBe(200);
    expect(await readSession(ana)).toMatchObject({ user: { email: "clara@example.com" } });
  });

  test("changes the password, and the other devices are signed out", async () => {
    const ana = await signUp(server);
    const phone = await signIn("ana");
    const answer = await ana.ask("/change-password", {
      currentPassword: PASSWORD,
      newPassword: NEW_PASSWORD,
      revokeOtherSessions: true,
    });

    expect(answer.status).toBe(200);
    expect(await readSession(ana)).not.toBeNull();
    expect(await readSession(phone)).toBeNull();
    expect(await readSession(await signIn("ana"))).toBeNull();
    expect(await readSession(await signIn("ana", NEW_PASSWORD))).not.toBeNull();
  });
});

describe("the owner of an account also", () => {
  test("the server always signs out other devices on password change", async () => {
    const ana = await signUp(server);
    const phone = await signIn("ana");
    const changed = await ana.ask("/change-password", {
      currentPassword: PASSWORD,
      newPassword: NEW_PASSWORD,
      revokeOtherSessions: false,
    });

    expect(changed.status).toBe(200);
    expect(await readSession(phone)).toBeNull();
    expect(await readSession(ana)).not.toBeNull();
  });

  test("only one concurrent password change can use the old password", async () => {
    const ana = await signUp(server);
    const answers = await Promise.all(
      [NEW_PASSWORD, "fresh-password-99"].map((newPassword) =>
        ana.ask("/change-password", { currentPassword: PASSWORD, newPassword }),
      ),
    );

    expect(answers.filter(({ ok }) => ok)).toHaveLength(1);
  });

  test("signs out the other devices, and not somebody else", async () => {
    const [ana, bia] = await Promise.all([signUp(server), signUp(server, "Bia")]);
    const phone = await signIn("ana");

    expect((await ana.ask("/revoke-other-sessions", {})).status).toBe(200);
    expect(await readSession(phone)).toBeNull();
    expect(await readSession(ana)).not.toBeNull();
    expect(await readSession(bia)).not.toBeNull();
  });

  test("deletes everything that the game knows about them, and nothing of somebody else", async () => {
    const [ana, bia] = await Promise.all([signUp(server), signUp(server, "Bia")]);
    const answer = await ana.ask("/delete-user", { password: PASSWORD });
    const left = [tables.user, tables.account, tables.session].map(
      (table) => server.database.select().from(table).all().length,
    );

    expect(answer.status).toBe(200);
    expect(left).toEqual([1, 1, 1]);
    expect(await readSession(ana)).toBeNull();
    expect(await readSession(bia)).toMatchObject({ user: { name: "Bia" } });
  });
});

const GUARDED = [
  ["/update-user", { username: "clara" }],
  ["/change-email", { newEmail: "clara@example.com" }],
  ["/delete-user", {}],
] as const;

describe("the server refuses", () => {
  test.each([
    ...GUARDED,
    ["/update-user", { name: "Clara" }],
    ["/revoke-other-sessions", {}],
    ["/change-password", { currentPassword: PASSWORD, newPassword: NEW_PASSWORD }],
  ] as const)("%s from who is signed out", async (path, form) => {
    await signUp(server);

    const before = server.database.select().from(tables.user).all();
    const answer = await new TestVisitor(server).ask(path, { ...form, password: PASSWORD });

    expect(answer.status).toBe(401);
    expect(server.database.select().from(tables.user).all()).toEqual(before);
  });

  test.each(GUARDED)("%s with a wrong password, or without one", async (path, form) => {
    const ana = await signUp(server);
    const before = server.database.select().from(tables.user).all();
    const answers = await Promise.all(
      [{}, WRONG, { password: null }, { password: "" }, { password: [PASSWORD] }].map(
        async (password) => await (await ana.ask(path, { ...form, ...password })).text(),
      ),
    );

    expect(answers).toEqual(answers.map(() => `{"code":"INVALID_PASSWORD"}`));

    expect(server.database.select().from(tables.user).all()).toEqual(before);
  });

  test("who tries many passwords in a page that somebody left open", async () => {
    const ana = await signUp(server);
    const statuses: number[] = [];

    for (let attempt = 0; attempt < 11; attempt += 1) {
      // eslint-disable-next-line no-await-in-loop -- the limit counts one attempt after the other
      statuses.push((await ana.ask("/delete-user", WRONG)).status);
    }

    expect(statuses.at(0)).toBe(400);
    expect(statuses.at(-1)).toBe(429);
  });
});

describe("the server does not accept", () => {
  test("the password of somebody else", async () => {
    const other = { ...newAccount("Bia"), password: NEW_PASSWORD };
    const ana = await signUp(server);

    await new TestVisitor(server).ask("/sign-up/email", other);

    const answer = await ana.ask("/delete-user", { password: NEW_PASSWORD });

    expect(answer.status).toBe(400);
    expect(server.database.select().from(tables.user).all()).toHaveLength(2);
  });

  test.each([
    ["a wrong password", { currentPassword: "not-the-password", newPassword: NEW_PASSWORD }],
    ["a short one", { currentPassword: PASSWORD, newPassword: "x".repeat(MIN_PASSWORD - 1) }],
    ["a long one", { currentPassword: PASSWORD, newPassword: "x".repeat(MAX_PASSWORD + 1) }],
  ])("a new password with %s", async (_, form) => {
    const ana = await signUp(server);

    expect((await ana.ask("/change-password", form)).status).toBe(400);
    expect(await readSession(await signIn("ana"))).not.toBeNull();
  });

  test.each([
    ["a name that could be code", { name: "<img>" }],
    ["an empty name", { name: "" }],
    ["a name that is too long", { name: "a".repeat(MAX_NICKNAME + 1) }],
    ["a name that is not text", { name: { first: "Ana" } }],
    ["no name", { name: null }],
    ["a picture", { image: "https://example.com/ana.png" }],
    ["the username of somebody else", { username: "BIA", password: PASSWORD }],
    ["a username with other letters", { username: "<b>", password: PASSWORD }],
    ["an empty username", { username: "", password: PASSWORD }],
    ["no username", { username: null, password: PASSWORD }],
    ["an email, which asks for the password", { email: "clara@example.com" }],
    ["what only the server decides", { emailVerified: true, id: "bia" }],
  ])("an account with %s", async (_, form) => {
    const ana = await signUp(server);

    await signUp(server, "Bia");

    const before = server.database.select().from(tables.user).all();
    const answer = await ana.ask("/update-user", form);

    expect(answer.status).toBe(400);
    expect(server.database.select().from(tables.user).all()).toEqual(before);
  });

  test("the email of somebody else, without telling that it has an account", async () => {
    const ana = await signUp(server);

    await signUp(server, "Bia");

    const answer = await ana.ask("/change-email", {
      newEmail: "bia@example.com",
      password: PASSWORD,
    });

    expect(answer.status).toBe(200);
    expect(await readSession(ana)).toMatchObject({ user: { email: "ana@example.com" } });
  });
});
