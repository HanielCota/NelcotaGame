import { findPart, setText } from "../page";
import { loadSettings, saveSettings, type Settings } from "./settings";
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
  gathering: { title: "Menu", close: "Fechar", leave: "" },
  alone: { title: "Pausa", close: "Continuar", leave: "Voltar para a sala" },
  together: { title: "Menu", close: "Continuar", leave: "Sair da partida" },
};

const PAGES = ["home", "settings", "controls"] as const;

type PageName = (typeof PAGES)[number];

const PAGE_TITLES: Readonly<Record<Exclude<PageName, "home">, string>> = {
  settings: "Configurações",
  controls: "Controles",
};

export interface Menu {
  /** Does nothing while another window waits for an answer. */
  open: (situation: Situation) => void;
  isOpen: () => boolean;
  /** Read on every picture, so each choice counts at once. */
  readSettings: () => Settings;
}

function findDialog(): HTMLDialogElement {
  const dialog = findPart("menu");

  if (!(dialog instanceof HTMLDialogElement)) {
    throw new Error("The menu of the page is not a dialog.");
  }

  return dialog;
}

/** One page at a time, all in the same window. Tells how to go to the first one. */
function createPages(dialog: HTMLDialogElement): (title: string) => void {
  const title = findPart("menu-title");
  const back = findPart("menu-back");
  let homeTitle = "";
  let page: PageName = "home";

  function showPage(shown: PageName): void {
    page = shown;
    back.hidden = shown === "home";
    setText(title, shown === "home" ? homeTitle : PAGE_TITLES[shown]);

    for (const name of PAGES) {
      findPart(`menu-${name}`).hidden = name !== shown;
    }
  }

  function goBack(): void {
    const opener = findPart(`open-${page}`);

    showPage("home");
    opener.focus();
  }

  for (const name of ["settings", "controls"] as const) {
    findPart(`open-${name}`).addEventListener("click", () => {
      showPage(name);
      back.focus({ preventScroll: true }); // the page starts from its top
    });
  }

  back.addEventListener("click", goBack);

  // Esc, and the gesture that goes back on a phone, leave one page at a time.
  dialog.addEventListener("cancel", (event) => {
    if (page !== "home") {
      event.preventDefault();
      goBack();
    }
  });

  return (name) => {
    homeTitle = name;
    showPage("home");
  };
}

/** The menu of the Esc key. It tells nothing about the match, only asks to leave it. */
export function createMenu(onLeave: () => void): Menu {
  const dialog = findDialog();
  const close = findPart("menu-close");
  const leave = findPart("menu-leave");
  const showHome = createPages(dialog);
  let settings = loadSettings();

  close.addEventListener("click", () => {
    dialog.close();
  });
  leave.addEventListener("click", () => {
    dialog.close(); // first, because it gives the focus back to where it was
    onLeave();
  });

  connectSettings(settings, (chosen) => {
    settings = chosen;
    saveSettings(chosen);
  });

  return {
    open(situation) {
      if (document.querySelector("dialog:modal") !== null) {
        return;
      }

      const words = WORDS[situation];

      setText(close, words.close);
      setText(leave, words.leave);
      findPart("menu-leave-line").hidden = words.leave === "";
      findPart("menu-note").hidden = situation !== "together";
      showHome(words.title);
      dialog.showModal();
    },
    isOpen: () => dialog.open,
    readSettings: () => settings,
  };
}
