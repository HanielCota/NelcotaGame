import { afterEach, beforeEach, describe, expect, test } from "bun:test";

import { MAX_PASSWORD, MAX_USERNAME, MIN_PASSWORD } from "@nelcota/protocol";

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

let server: TestServer;

beforeEach(() => {
  server = startTestServer();
});

afterEach(async () => {
  await server.stop();
});

describe("a new account", () => {
  test("is signed in at once, by a cookie that no script reads", async () => {
    const visitor = new TestVisitor(server);
    const response = await visitor.ask("/sign-up/email", newAccount("Ana"));
    const [cookie] = response.headers.getSetCookie();

    expect(cookie).toContain("HttpOnly");
    expect(cookie).toContain("Secure");
    expect(cookie).toContain("SameSite=Lax");
    expect(await readSession(visitor)).toMatchObject({ user: { name: "Ana", username: "ana" } });
  });

  test("keeps neither the password nor where the person is", async () => {
    await signUp(server);

    const [account] = server.database.select().from(tables.account).all();
    const [session] = server.database.select().from(tables.session).all();

    expect(account?.password).toStartWith("$argon2id$");
    expect(session).toMatchObject({ ipAddress: null, userAgent: null });
  });

  test("needs a username and an email that nobody has", async () => {
    await signUp(server);

    const visitor = new TestVisitor(server);
    const sameName = await visitor.ask("/sign-up/email", {
      ...newAccount("ANA"),
      email: "other@example.com",
    });
    const sameEmail = await visitor.ask("/sign-up/email", {
      ...newAccount("Bia"),
      email: "Ana@example.com",
    });

    expect(await sameName.json()).toMatchObject({ code: "USERNAME_IS_ALREADY_TAKEN" });
    expect(await sameEmail.json()).toMatchObject({
      code: "USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL",
    });
    expect(server.database.select().from(tables.user).all()).toHaveLength(1);
  });

  test("is made only once when two people ask for the same username together", async () => {
    const answers = await Promise.all(
      ["one@example.com", "two@example.com"].map((email) =>
        new TestVisitor(server).ask("/sign-up/email", { ...newAccount("Ana"), email }),
      ),
    );

    expect(answers.filter(({ ok }) => ok)).toHaveLength(1);
    expect(server.database.select().from(tables.user).all()).toHaveLength(1);
  });
});

describe("the limits of a new account", () => {
  test.each([
    ["the shortest password", { password: "x".repeat(MIN_PASSWORD) }],
    ["the longest password", { password: "x".repeat(MAX_PASSWORD) }],
    ["the shortest username", { name: "Ana", username: "Ana" }],
    [
      "the longest username",
      { name: "a".repeat(MAX_USERNAME), username: "a".repeat(MAX_USERNAME) },
    ],
  ])("accepts %s", async (_, change) => {
    const visitor = new TestVisitor(server);
    const response = await visitor.ask("/sign-up/email", { ...newAccount("Bia"), ...change });

    expect(response.status).toBe(200);
  });

  test.each([
    ["a password that is too short", { password: "x".repeat(MIN_PASSWORD - 1) }],
    ["a password that is too long", { password: "x".repeat(MAX_PASSWORD + 1) }],
    ["a username that is too short", { name: "An", username: "An" }],
    [
      "a username that is too long",
      { name: "a".repeat(MAX_USERNAME + 1), username: "a".repeat(MAX_USERNAME + 1) },
    ],
    ["a username with other letters", { name: "<b>Ana", username: "<b>Ana" }],
    ["no username", { username: undefined }],
    ["a name that is not the username", { name: "Somebody else" }],
    ["an email that is not one", { email: "ana" }],
    ["an email that is too long", { email: `ana@${"example.".repeat(40)}com` }],
    ["no password", { password: undefined }],
  ])("is refused with %s", async (_, change) => {
    const visitor = new TestVisitor(server);
    const response = await visitor.ask("/sign-up/email", { ...newAccount("Ana"), ...change });

    expect(response.status).toBeWithin(400, 500);
    expect(server.database.select().from(tables.user).all()).toEqual([]);
  });

  test("does not choose what only the server decides", async () => {
    const visitor = new TestVisitor(server);

    await visitor.ask("/sign-up/email", {
      ...newAccount("Ana"),
      emailVerified: true,
      image: "https://example.com/ana.png",
    });

    const users = server.database.select().from(tables.user).all();

    expect(users.map(({ image }) => image)).not.toContain("https://example.com/ana.png");
    expect(users.map(({ emailVerified }) => emailVerified)).not.toContain(true);
  });
});

describe("who has an account", () => {
  test("signs in, with capital letters or without them", async () => {
    await signUp(server);

    const visitor = new TestVisitor(server);
    const response = await visitor.ask("/sign-in/username", {
      username: "aNa",
      password: PASSWORD,
    });

    expect(response.status).toBe(200);
    expect(await readSession(visitor)).toMatchObject({ user: { name: "Ana" } });
  });

  test("hears the same about a wrong password and about a username that does not exist", async () => {
    await signUp(server);

    const visitor = new TestVisitor(server);
    const wrong = await visitor.ask("/sign-in/username", { username: "ana", password: "nothing1" });
    const unknown = await visitor.ask("/sign-in/username", {
      username: "bia",
      password: "nothing1",
    });

    expect([wrong.status, unknown.status]).toEqual([401, 401]);
    expect(await wrong.json()).toEqual(await unknown.json());
    expect(await readSession(visitor)).toBeNull();
  });

  test("signs out for good, even for who copied the cookie", async () => {
    const visitor = await signUp(server);
    const thief = new TestVisitor(server);

    thief.cookie = visitor.cookie;
    await visitor.ask("/sign-out", {});

    expect(await readSession(thief)).toBeNull();
  });
});
