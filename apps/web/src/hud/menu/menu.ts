import { findPart, setText } from "../page";
import { type ChosenSettings, completeSettings, DEFAULT_SETTINGS, type Settings } from "./settings";
import { connectSettings } from "./settings-page";

/** Where the person is when the menu opens: before a match, in one that waits, or in one that does not. */
export type Situation = "gathering" | "alone" | "together";

interface Words {
  title: string;
  close: string;
  /** Empty when there is nothing to leave. */
  leave: string;
}

const WORDS: Readonly<Record<Situation, Words>> = {
  gathering: { title: "Menu", close: "Fechar o menu", leave: "" },
  alone: { title: "Pausa", close: "Continuar", leave: "Sair da partida" },
  together: { title: "Menu", close: "Continuar", leave: "Sair da partida" },
};

const OPENED_PAGES = ["settings", "controls", "install", "updates"] as const;

type OpenedPage = (typeof OPENED_PAGES)[number];
type PageName = OpenedPage | "home";

const PAGE_TITLES: Readonly<Record<OpenedPage, string>> = {
  settings: "Configurações",
  controls: "Controles",
  install: "Instalar jogo",
  updates: "Atualizações",
};

export interface Menu {
  /** Does nothing while another window waits for an answer. */
  open: (situation: Situation) => void;
  isOpen: () => boolean;
  /** Read on every picture, so each choice counts at once. */
  readSettings: () => Settings;
  /** What the person chose, and what happens to it. */
  showSettings: (chosen: ChosenSettings, about: string) => void;
}

interface MenuActions {
  onLeave: () => void;
  /** The choice counts only when it comes back in `showSettings`. */
  onChoose: (choice: Partial<Settings>) => void;
}

function findDialog(): HTMLDialogElement {
  const dialog = findPart("menu");

  if (!(dialog instanceof HTMLDialogElement)) {
    throw new Error("The menu of the page is not a dialog.");
  }

  return dialog;
}

/** Room for the list of pages beside the one that is open. The same width as in `menu.css`. */
const WIDE = "(min-width: 700px)";

/** What the part that scrolls is to who does not see it, or has no mouse to scroll it. */
function tellPage(pages: HTMLElement, page: PageName): void {
  pages.removeAttribute("tabindex");

  if (page === "home") {
    return;
  }

  pages.setAttribute("aria-labelledby", `${page}-title`);

  // Pages without a visible control need a place from where the keyboard scrolls.
  if (page !== "settings") {
    pages.tabIndex = 0;
  }
}

/**
 * The pages of the window. A wide one always shows the list, beside one of them. A narrow one shows
 * the list or a page, with the way back. Gives how to start from the beginning.
 */
function createPages(dialog: HTMLDialogElement): (title: string) => void {
  const title = findPart("menu-title");
  const back = findPart("menu-back");
  const pages = findPart("menu-pages");
  const wide = matchMedia(WIDE);
  let homeTitle = "";
  let page: PageName = "home";

  function showPage(asked: PageName): void {
    page = asked === "home" && wide.matches ? "settings" : asked;
    back.hidden = wide.matches || page === "home";
    setText(title, page === "home" || wide.matches ? homeTitle : PAGE_TITLES[page]);
    findPart("menu-home").hidden = page !== "home" && !wide.matches;

    for (const name of OPENED_PAGES) {
      findPart(`menu-${name}`).hidden = name !== page;
      findPart(`open-${name}`).ariaCurrent = name === page ? "page" : null;
    }

    tellPage(pages, page);
  }

  function goBack(): void {
    const opener = findPart(`open-${page}`);

    showPage("home");
    (opener.hidden === false ? opener : findPart("menu-close")).focus();
  }

  for (const name of OPENED_PAGES) {
    findPart(`open-${name}`).addEventListener("click", () => {
      showPage(name);
      pages.scrollTop = 0;

      if (!wide.matches) {
        back.focus(); // the list where the focus was is gone
      }
    });
  }

  back.addEventListener("click", goBack);
  wide.addEventListener("change", () => {
    showPage(page);
  });

  // Esc, and the gesture that goes back on a phone, leave one page at a time.
  dialog.addEventListener("cancel", (event) => {
    if (page !== "home" && !wide.matches) {
      event.preventDefault();
      goBack();
    }
  });

  return (name) => {
    homeTitle = name;
    showPage("home");
  };
}

/** Safari does not know `closedby`, which closes the window with a press outside of it. */
function closeFromOutside(dialog: HTMLDialogElement): void {
  if ("closedBy" in HTMLDialogElement.prototype) {
    return;
  }

  dialog.addEventListener("click", ({ target, clientX, clientY }) => {
    const { left, right, top, bottom } = dialog.getBoundingClientRect();
    const isInside = clientX >= left && clientX <= right && clientY >= top && clientY <= bottom;

    if (target === dialog && !isInside) {
      dialog.close();
    }
  });
}

/** The styles of the page choose the drawings of the cursor from this. */
function showCursor({ hasBigCursor }: Settings): void {
  document.documentElement.dataset["cursor"] = hasBigCursor ? "big" : "usual";
}

/** The menu of the Esc key. It tells nothing about the match, only asks to leave it. */
export function createMenu({ onLeave, onChoose }: MenuActions): Menu {
  const dialog = findDialog();
  const close = findPart("menu-close");
  const leave = findPart("menu-leave");
  const showHome = createPages(dialog);
  const about = findPart("settings-about");
  const lessMovement = matchMedia("(prefers-reduced-motion: reduce)");
  let settings = DEFAULT_SETTINGS;
  const showChoices = connectSettings({
    onTry(choice) {
      settings = { ...settings, ...choice };
    },
    onChoose,
  });

  closeFromOutside(dialog);

  for (const way of [close, findPart("menu-cross")]) {
    way.addEventListener("click", () => {
      dialog.close();
    });
  }

  leave.addEventListener("click", () => {
    dialog.close(); // first, because it gives the focus back to where it was
    onLeave();
  });

  return {
    open(situation) {
      if (document.querySelector("dialog:modal") !== null) {
        return;
      }

      const words = WORDS[situation];

      setText(close, words.close);
      setText(findPart("menu-leave-text"), words.leave);
      leave.hidden = words.leave === "";
      findPart("menu-note").hidden = situation !== "together";
      showHome(words.title);
      dialog.showModal();
    },
    isOpen: () => dialog.open,
    readSettings: () => settings,
    showSettings(chosen, text) {
      settings = completeSettings(chosen, lessMovement.matches);
      showChoices(settings);
      showCursor(settings);
      setText(about, text);
    },
  };
}
