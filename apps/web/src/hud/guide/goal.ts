import { BOSSES, type BossKind, nextPhase, type Phase } from "@nelcota/game";

import { FOE_LOOKS } from "../foes/foe-looks";
import { findPart, setText } from "../page";
import { describeNews, describePhase, findNextBoss, type Progress } from "./goal-text";

const DONE_TITLE = "A campina está livre";
const DONE_TEXT = "Para jogar de novo, abra Amigos e volte para a sala.";
const REST_TEXT = "A próxima fase já vai começar.";

/** Where each one stands guard, in the names of the list of places. */
const GUARDED: Readonly<Record<BossKind, string>> = {
  queenNut: "perto da Lagoa",
  mudCashew: "perto do Brejo",
  goldCashew: "perto da Roda de Pedra",
  stoneCashew: "na Pedreira",
  kingCashew: "na Roda de Pedra",
};

export interface Goal {
  /** Who has just entered a match hears the phase again. */
  start: () => void;
  /** The meters go to the next boss. */
  show: (progress: Progress, meters: number) => void;
}

function titleOf(progress: Progress): string {
  const { phase } = progress;

  switch (findNextBoss(progress)) {
    case null:
      return nextPhase(phase) === null ? DONE_TITLE : `Fase ${phase} vencida`;
    case "kingCashew":
      return `Fase ${phase}: derrote o Cajuzão`;
    default:
      return `Fase ${phase}: derrote os chefes`;
  }
}

function describeWay(progress: Progress, meters: number): string {
  const boss = findNextBoss(progress);

  if (boss !== null) {
    const { name } = FOE_LOOKS[progress.phase][boss];

    return `${name}, ${GUARDED[boss]}: ${Math.round(meters)} m`;
  }

  return nextPhase(progress.phase) === null ? DONE_TEXT : REST_TEXT;
}

/** The pictures of everybody to defeat. The styles read `data-state`. */
function createBossRow(row: HTMLElement): (progress: Progress) => void {
  const bosses = BOSSES.map((kind) => {
    const item = document.createElement("li");
    const picture = document.createElement("img");

    item.className = "ring";
    picture.width = 192;
    picture.height = 192;
    item.append(picture);
    row.append(item);

    return { kind, item, picture };
  });

  let painted: Phase | null = null;

  return (progress) => {
    const { phase, defeatedBosses } = progress;
    const next = findNextBoss(progress);

    for (const { kind, item, picture } of bosses) {
      const isDefeated = defeatedBosses.includes(kind);
      const look = FOE_LOOKS[phase][kind];

      item.dataset["state"] = isDefeated ? "defeated" : "waiting";
      item.toggleAttribute("data-next", kind === next);
      picture.alt = isDefeated ? `${look.name}, fora de combate` : look.name;

      if (phase !== painted) {
        picture.src = look.picture;
      }
    }

    painted = phase;
  };
}

/** Big words that go away by themselves. Whoever listens to the page hears them too. */
function createNews(): (text: string) => void {
  const news = findPart("news");

  news.addEventListener("animationend", () => {
    news.replaceChildren();
  });

  return (text) => {
    const words = document.createElement("span");

    words.textContent = text;
    news.replaceChildren(words); // a new element starts the animation again
  };
}

/** What everybody has to do in the match, who is missing and where the next one is. */
export function createGoal(): Goal {
  const title = findPart("goal-title");
  const count = findPart("goal-count");
  const next = findPart("goal-next");
  const showRow = createBossRow(findPart("bosses"));
  const tell = createNews();
  let shown: Progress | null = null;

  function showProgress(progress: Progress): void {
    const looks = FOE_LOOKS[progress.phase];
    // Who enters in the middle of a match hears where they are, and not the old news.
    const news =
      shown === null
        ? describePhase(progress.phase)
        : describeNews(shown, progress, (boss) => looks[boss].name);

    showRow(progress);
    setText(title, titleOf(progress));
    setText(count, `${progress.defeatedBosses.length}/${BOSSES.length}`);
    shown = progress;

    if (news !== null) {
      tell(news);
    }
  }

  return {
    start() {
      shown = null;
    },
    show({ phase, defeatedBosses }, meters) {
      const isNews =
        shown?.phase !== phase || shown.defeatedBosses.length !== defeatedBosses.length;

      if (isNews) {
        showProgress({ phase, defeatedBosses });
      }

      setText(next, describeWay({ phase, defeatedBosses }, meters));
    },
  };
}
