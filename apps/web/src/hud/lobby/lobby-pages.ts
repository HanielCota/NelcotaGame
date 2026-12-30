import { findPart } from "../page";

export type LobbyPage = "home" | "ways" | "room" | "heroes" | "upgrades" | "shop";

const PAGES: readonly LobbyPage[] = ["home", "ways", "room", "heroes", "upgrades", "shop"];

/** The button of the bar that is lit in each page. Who is in a room plays there, and not alone. */
const TABS: Readonly<Record<LobbyPage, string>> = {
  home: "to-home",
  ways: "to-play",
  room: "to-play",
  heroes: "to-heroes",
  upgrades: "to-upgrades",
  shop: "to-shop",
};

export interface LobbyPages {
  readNow: () => LobbyPage;
  open: (page: LobbyPage) => void;
}

/** The pages before a match, of which one is seen at a time. */
export function createLobbyPages(): LobbyPages {
  const lobby = findPart("lobby");
  let now: LobbyPage = "home";

  return {
    readNow: () => now,
    open(page) {
      const hadFocus = findPart(now).contains(document.activeElement);

      now = page;
      lobby.dataset["page"] = page;

      for (const name of PAGES) {
        findPart(name).hidden = name !== page;
      }

      for (const tab of new Set(Object.values(TABS))) {
        findPart(tab).ariaCurrent = tab === TABS[page] ? "page" : null;
      }

      // What had it is gone with its page.
      if (hadFocus && !findPart(page).contains(document.activeElement)) {
        findPart("play").focus();
      }
    },
  };
}
