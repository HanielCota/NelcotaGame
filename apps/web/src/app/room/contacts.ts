import {
  type Contact,
  MAX_CONTACTS,
  MAX_USERNAME,
  MIN_USERNAME,
  readUsername,
} from "@nelcota/protocol";

import { createCallNote } from "../../hud/contacts/call-note";
import { type ContactsStatus, createContactsWindow } from "../../hud/contacts/contacts-window";
import { type AskProblem, connectToContacts, type ContactsLine } from "../../network/contacts";
import { findContacts } from "../../network/server-address";

const PROBLEMS: Readonly<Record<AskProblem, string>> = {
  noAccount: "Ninguém tem este usuário. Confira com o seu amigo.",
  yourself: "Este é o seu usuário. Peça o do seu amigo.",
  alreadyFriends: "Vocês já são amigos.",
  alreadyAsked: "Você já pediu. Falta o seu amigo aceitar.",
  listFull: `A sua lista está cheia. Cabem ${MAX_CONTACTS} pessoas.`,
  theirListFull: "A lista desta pessoa está cheia.",
  gone: "Esta pessoa não está mais na sua lista.",
  offline: "Este amigo acabou de sair do jogo.",
  noRoom: "A sua sala fechou. Tente de novo.",
  roomFull: "A sua sala está cheia.",
  alreadyHere: "Este amigo já está na sua sala.",
  tooMany: "Foram muitas tentativas. Espere alguns minutos.",
  unreachable: "O servidor não respondeu. Tente de novo daqui a pouco.",
};

const BAD_USERNAME = `O usuário tem de ${MIN_USERNAME} a ${MAX_USERNAME} letras sem acento, números, pontos ou sublinhados.`;

/** Where a friend has to be for their call to still be worth something. */
const IN_ROOM: ReadonlySet<Contact["state"]> = new Set(["gathering", "playing"]);

interface ContactsActions {
  /** Opens a room, if there is none. False when it did not open. */
  openRoom: () => Promise<boolean>;
  enterRoom: (room: string) => void;
  copyInvite: () => void;
}

export interface ContactsDesk {
  open: () => void;
  close: () => void;
  /** Who is signed in now, also after a change of name. Null when nobody is. */
  follow: (username: string | null) => void;
}

/** The friends of who is signed in: the window with all of them, and the calls that arrive. */
class FriendsOfAccount implements ContactsDesk {
  private readonly actions: ContactsActions;
  private readonly page = createContactsWindow({
    onAdd: (username) => this.add(username),
    onAccept: (who) => this.ask({ kind: "accept", who }),
    onRemove: (who) => this.ask({ kind: "remove", who }),
    onInvite: (who) => this.invite(who),
    onEnter: (who) => {
      this.enter(who);
    },
    onCopy: () => {
      this.actions.copyInvite();
    },
  });
  private readonly showCall = createCallNote({
    onEnter: () => {
      this.enter(this.findLastCaller());
    },
    onDismiss: () => {
      this.forget(this.findLastCaller());
    },
  });
  private line: ContactsLine | null = null;
  /** Null while the server did not tell. */
  private contacts: readonly Contact[] | null = null;
  private isLost = false;
  /** The room that each friend called to, in the order of the calls. */
  private readonly calls = new Map<string, string>();

  constructor(actions: ContactsActions) {
    this.actions = actions;
  }

  open(): void {
    this.page.open();
  }

  close(): void {
    this.page.close();
  }

  follow(username: string | null): void {
    this.page.showOwner(username);

    if (username === null) {
      this.leave();

      return;
    }

    if (this.line !== null) {
      this.line.ask({ kind: "rename" }).catch(console.error);

      return;
    }

    this.line = connectToContacts(findContacts(location), {
      onContacts: (contacts) => {
        this.isLost = false;
        this.contacts = contacts;
        this.show();
      },
      onInvited: (from, room) => {
        this.calls.delete(from); // the last call goes to the end
        this.calls.set(from, room);
        this.show();
      },
      onTrouble: () => {
        this.isLost = true;
        this.show();
      },
    });
    this.show();
  }

  private leave(): void {
    this.line?.leave();
    this.line = null;
    this.contacts = null;
    this.isLost = false;
    this.show();
  }

  private show(): void {
    this.forgetOldCalls();
    this.page.show(this.describe());

    const caller = this.findLastCaller();

    this.showCall(this.contacts?.find(({ id }) => id === caller)?.name ?? null);
  }

  private describe(): ContactsStatus {
    if (this.isLost) {
      return { kind: "lost" };
    }

    if (this.contacts === null) {
      return { kind: "connecting" };
    }

    return {
      kind: "ready",
      contacts: this.contacts.map((contact) => ({
        ...contact,
        isCalling: this.calls.has(contact.id),
      })),
    };
  }

  /** The room of who left it may not exist anymore. */
  private forgetOldCalls(): void {
    const inRoom = new Set(
      this.contacts?.filter(({ state }) => IN_ROOM.has(state)).map(({ id }) => id),
    );

    for (const id of this.calls.keys()) {
      if (!inRoom.has(id)) {
        this.calls.delete(id);
      }
    }
  }

  private findLastCaller(): string {
    return [...this.calls.keys()].at(-1) ?? "";
  }

  private forget(who: string): void {
    this.calls.delete(who);
    this.show();
  }

  private enter(who: string): void {
    const room = this.calls.get(who);

    if (room === undefined) {
      return;
    }

    this.forget(who);
    this.page.close();
    this.actions.enterRoom(room);
  }

  private async ask(request: Parameters<ContactsLine["ask"]>[0]): Promise<string | null> {
    const problem = this.line === null ? "unreachable" : await this.line.ask(request);

    return problem === null ? null : PROBLEMS[problem];
  }

  private async add(text: string): Promise<string | null> {
    const username = readUsername(text);

    return username === null ? BAD_USERNAME : await this.ask({ kind: "add", username });
  }

  private async invite(who: string): Promise<string | null> {
    const hasRoom = await this.actions.openRoom();

    return hasRoom ? await this.ask({ kind: "invite", who }) : PROBLEMS.unreachable;
  }
}

export function openContacts(actions: ContactsActions): ContactsDesk {
  return new FriendsOfAccount(actions);
}
