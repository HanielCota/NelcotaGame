import { expect, mock, spyOn, test } from "bun:test";

import { type PreferenceChange, readPreferences } from "@nelcota/protocol";

import { type Keeping, PreferenceDesk } from "./preferences";

/** A server that answers only when the test says so. */
class SlowServer {
  readonly asked: PreferenceChange[] = [];
  private answers: ((isKept: boolean) => void)[] = [];

  readonly save = async (change: PreferenceChange): Promise<boolean> => {
    const { promise, resolve } = Promise.withResolvers<boolean>();

    this.asked.push(change);
    this.answers.push(resolve);

    return await promise;
  };

  async answer(isKept: boolean): Promise<void> {
    this.answers.shift()?.(isKept);
    await Bun.sleep(0);
  }
}

function openDesk(): { server: SlowServer; desk: PreferenceDesk; heard: Keeping[] } {
  const server = new SlowServer();
  const desk = new PreferenceDesk(server);
  const heard: Keeping[] = [];

  desk.follow((_, keeping) => {
    heard.push(keeping);
  });

  return { server, desk, heard };
}

test("an interrupted write releases the queue and the next save keeps both changes", async () => {
  using report = spyOn(console, "error").mockImplementation(() => {});
  const error = new Error("Interrupted");
  const save = mock(() => Promise.resolve(true)).mockRejectedValueOnce(error);
  const desk = new PreferenceDesk({ save });

  desk.signIn(readPreferences());
  desk.change({ hasShake: false });
  await Bun.sleep(0);
  desk.change({ quality: "light" });
  expect(report).toHaveBeenCalledWith(error);
  expect(save).toHaveBeenLastCalledWith({ hasShake: false, quality: "light" });
});

test("a choice counts at once, and what comes meanwhile goes together after it", async () => {
  const { server, desk, heard } = openDesk();

  desk.signIn(readPreferences({ hero: "iceArcher" }));
  desk.change({ hasShake: false });
  desk.change({ quality: "medium" });
  desk.change({ quality: "light" });

  expect(desk.now).toMatchObject({ hero: "iceArcher", hasShake: false, quality: "light" });
  expect(server.asked).toEqual([{ hasShake: false }]);

  await server.answer(true);
  await server.answer(true);

  expect(server.asked).toEqual([{ hasShake: false }, { quality: "light" }]);
  expect(heard.at(-1)).toBe("kept");
});

test("what waits for its turn goes at once when the page closes", async () => {
  const { server, desk } = openDesk();

  desk.leave().catch(console.error); // nobody is signed in
  desk.signIn(readPreferences());
  desk.leave().catch(console.error); // nothing changed
  desk.change({ hasShake: false });
  desk.change({ quality: "light" });
  desk.leave().catch(console.error);
  desk.leave().catch(console.error);

  expect(server.asked).toEqual([{ hasShake: false }, { quality: "light" }]);

  // The page did not close after all, and the server had not kept it.
  await server.answer(true);
  await server.answer(false);
  desk.change({ hasNumbers: false });

  expect(server.asked.at(-1)).toEqual({ quality: "light", hasNumbers: false });
});

test("hiding the page cannot send a newer value ahead of the same choice", async () => {
  const { server, desk } = openDesk();

  desk.signIn(readPreferences());
  desk.change({ quality: "medium" });
  desk.change({ quality: "light" });
  const hidden = desk.leave();

  expect(server.asked).toEqual([{ quality: "medium" }]);
  await server.answer(false);
  expect(server.asked).toEqual([{ quality: "medium" }, { quality: "light" }]);
  await server.answer(true);
  await hidden;
});

test("a save started on hide keeps its place ahead of newer choices", async () => {
  const { server, desk, heard } = openDesk();

  desk.signIn(readPreferences());
  desk.change({ hasShake: false });
  desk.change({ quality: "medium" });
  const hidden = desk.leave();

  await server.answer(true);
  desk.change({ quality: "light" });
  expect(server.asked).toHaveLength(2);
  await server.answer(false);
  expect(server.asked.at(-1)).toEqual({ quality: "light" });
  await server.answer(true);
  await hidden;
  expect(heard.at(-1)).toBe("kept");
});

test("what the server did not keep is told, and goes again with the next choice", async () => {
  const { server, desk, heard } = openDesk();

  desk.signIn(readPreferences());
  desk.change({ hasShake: false });
  await server.answer(false);

  expect(heard.at(-1)).toBe("lost");
  expect(desk.now.hasShake).toBe(false);

  desk.change({ quality: "light" });
  await server.answer(true);

  expect(server.asked.at(-1)).toEqual({ hasShake: false, quality: "light" });
  expect(heard.at(-1)).toBe("kept");
});

test("who is signed out has the usual choices, and nothing of them goes to the server", () => {
  const { server, desk, heard } = openDesk();

  desk.signIn(readPreferences({ quality: "light" }));
  desk.signOut();

  expect(desk.now).toEqual(readPreferences());

  desk.change({ hasNumbers: false });

  expect(desk.now.hasNumbers).toBe(false);
  expect(server.asked).toEqual([]);
  expect(heard.at(-1)).toBe("signedOut");
});

test("the late answer about one account says nothing to the next one", async () => {
  const { server, desk, heard } = openDesk();

  desk.signIn(readPreferences());
  desk.change({ quality: "light" });
  desk.signOut();
  desk.signIn(readPreferences());
  await server.answer(false);

  expect(heard.at(-1)).toBe("kept");

  desk.change({ hasShake: true });

  expect(server.asked.at(-1)).toEqual({ hasShake: true });
});

test("queued choices never follow a change of account", async () => {
  const { server, desk } = openDesk();

  desk.signIn(readPreferences());
  desk.change({ hasShake: false });
  desk.change({ quality: "medium" });
  desk.signOut();
  desk.signIn(readPreferences());
  await server.answer(true);

  expect(server.asked).toEqual([{ hasShake: false }]);
});

test("a newer choice sends the pending changes even if the first write fails", async () => {
  const { server, desk } = openDesk();

  desk.signIn(readPreferences());
  desk.change({ hasNumbers: false });
  desk.change({ quality: "medium" });
  await server.answer(false);

  expect(server.asked.at(-1)).toEqual({ hasNumbers: false, quality: "medium" });
  await server.answer(true);
});

test("leaving flushes independent fields even when one has to wait", async () => {
  const { server, desk } = openDesk();

  desk.signIn(readPreferences());
  desk.change({ quality: "medium" });
  desk.change({ quality: "light", hasFps: true, hasPing: true });

  const leaving = desk.leave();

  expect(server.asked).toEqual([{ quality: "medium" }, { hasFps: true, hasPing: true }]);
  await server.answer(true);
  await server.answer(true);
  expect(server.asked[2]).toEqual({ quality: "light" });
  await server.answer(true);
  await leaving;
});
