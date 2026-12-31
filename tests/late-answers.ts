import { selectLoop } from "../apps/web/src/audio/mixer/loop-player";
import { createAccountWindow } from "../apps/web/src/hud/account/account-window";
import { createContactsWindow } from "../apps/web/src/hud/contacts/contacts-window";
import { createInvite } from "../apps/web/src/hud/friends/invite";
import { findInput, findPart } from "../apps/web/src/hud/page";

/** Run the real controls with replies that arrive only after the player has moved on. */
const nextTurn = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 0));

function submit(id: string): void {
  findPart(id).dispatchEvent(new Event("submit", { cancelable: true }));
}

async function copyOldInvite(): Promise<string | null> {
  const copy = Promise.withResolvers<void>();

  Object.defineProperty(navigator, "clipboard", { value: { writeText: () => copy.promise } });

  const invite = createInvite({
    box: "lobby-invite",
    address: "lobby-address",
    copy: "lobby-copy",
  });

  invite.show("room-A");

  const pending = invite.copy();

  invite.show("room-B");
  copy.resolve();
  await pending;

  return findPart("lobby-copy").textContent;
}

function unexpected(): never {
  throw new Error("Unexpected request.");
}

async function askFriends() {
  const first = Promise.withResolvers<string | null>();
  const second = Promise.withResolvers<string | null>();
  const friends = createContactsWindow({
    onAdd: (name) => (name === "first" ? first.promise : second.promise),
    onAccept: unexpected,
    onRemove: unexpected,
    onInvite: unexpected,
    onEnter: unexpected,
    onCopy: unexpected,
  });
  const input = findInput("contacts-username");

  friends.open();
  input.value = "first";
  submit("contacts-form");
  input.value = "second";
  first.resolve(null);
  await nextTurn();

  const typed = input.value;
  const closed = Promise.withResolvers<void>();

  findPart("contacts").addEventListener("close", () => closed.resolve(), { once: true });
  input.value = "third";
  submit("contacts-form");
  friends.close();
  await closed.promise;
  friends.open();
  second.resolve("Old error");
  await nextTurn();
  friends.close();

  return { typed, news: findPart("contacts-news").textContent };
}

async function changeName() {
  const name = Promise.withResolvers<null>();
  const limit = { least: 1, most: 50 };
  let signOuts = 0;
  const account = createAccountWindow(
    { name: limit, username: limit, email: limit, password: limit, currentPassword: limit },
    {
      "change-name": () => name.promise,
      "signed-in": () => {
        signOuts += 1;

        return Promise.resolve(null);
      },
      "sign-in": unexpected,
      "sign-up": unexpected,
      "change-email": unexpected,
      "change-username": unexpected,
      "change-password": unexpected,
      "delete-account": unexpected,
      devices: unexpected,
    },
  );

  account.show({ name: "Ana", username: "ana", email: "ana@example.com" });
  account.open("change-name");
  submit("change-name-form");
  findPart("account-close").click();
  account.open("signed-in");
  submit("signed-in-form");
  await nextTurn();
  account.open("change-name");
  name.resolve(null);
  await nextTurn();

  const open = findPart("account").hasAttribute("open");

  findPart("account-close").click();

  return { signOuts, open };
}

/** A single pending file can be selected twice before it is ready. Count starts without playing it. */
async function countStarts(): Promise<number> {
  const context = new AudioContext();
  const file = Promise.withResolvers<AudioBuffer>();
  const play = selectLoop(
    () => file.promise,
    (buffer) => {
      const source = new AudioBufferSourceNode(context, { buffer });

      source.start();
    },
    () => undefined,
  );
  const loop = { url: "first", volume: 0, loopSeconds: 1 };
  const start = Object.getOwnPropertyDescriptor(AudioBufferSourceNode.prototype, "start");
  let starts = 0;

  AudioBufferSourceNode.prototype.start = () => {
    starts += 1;
  };

  try {
    play(loop);
    play(null);
    play(loop);
    file.resolve(context.createBuffer(1, 1, 44100));
    await nextTurn();

    return starts;
  } finally {
    if (start !== undefined) {
      Object.defineProperty(AudioBufferSourceNode.prototype, "start", start);
    }

    await context.close();
  }
}

const results = {
  starts: await countStarts(),
  copy: await copyOldInvite(),
  friends: await askFriends(),
  account: await changeName(),
};

document.body.replaceChildren(JSON.stringify(results));
document.body.id = "finished";
