import { type ContactsNews, readContactsRequest } from "@nelcota/protocol";

import type { Players } from "../accounts/account-players";
import type { SocketLink, Visitor } from "../sockets";
import type { ContactLink, Contacts } from "./contacts";

interface Parts {
  contacts: Contacts;
  players: Players;
}

/** One page that hears about the friends of somebody. */
export function createContactVisitor({ contacts, players }: Parts, player: string): Visitor {
  let link: (SocketLink & ContactLink) | null = null;

  function answer(news: ContactsNews): void {
    link?.send(news);
  }

  return {
    open(opened) {
      link = opened;

      if (!contacts.enter(player, opened)) {
        opened.close("tooMany");
      }
    },
    hear(text) {
      const request = readContactsRequest(text);

      // The account may have been deleted by another page.
      if (request === null || players.readName(player) === null) {
        return "notAllowed";
      }

      answer({ kind: "answered", problem: contacts.answer(player, request) });

      return null;
    },
    leave() {
      if (link !== null) {
        contacts.leave(player, link);
      }
    },
  };
}
