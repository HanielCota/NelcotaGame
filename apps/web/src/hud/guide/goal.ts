import { MINI_BOSSES, type MiniBossKind } from "@nelcota/game";

import { FOE_LOOKS } from "../foes/foe-looks";
import { findPart, setText } from "../page";
import { describeNews, findNextBoss, START_NEWS } from "./goal-text";

const TITLE = "Derrote os quatro chefes";
const DONE_TITLE = "A campina está livre";
const DONE_TEXT = "Para jogar de novo, abra Amigos e volte para a sala.";

/** Where each one stands guard, in the names of the list of places. */
const GUARDED: Readonly<Record<MiniBossKind, string>> = {
  queenNut: "perto da Lagoa",
  mudCashew: "perto do Brejo",
  goldCashew: "perto da Roda de Pedra",
  stoneCashew: "na Pedreira",
};

export interface Goal {
  /** Announces the goal to who has just entered a match. */
  start: () => void;
  /** The meters go to the next boss. */
  show: (defeated: readonly MiniBossKind[], meters: number) => void;
}

function nameOf(boss: MiniBossKind): string {
  return FOE_LOOKS[boss].name;
}

/** The pictures of everybody to defeat. The styles read `data-state`. */
function createBossRow(row: HTMLElement): (defeated: readonly MiniBossKind[]) => void {
  const bosses = MINI_BOSSES.map((kind) => {
    const item = document.createElement("li");
    const picture = document.createElement("img");

    item.className = "ring";
    picture.src = FOE_LOOKS[kind].picture;
    picture.width = 192;
    picture.height = 192;
    item.append(picture);
    row.append(item);

    return { kind, item, picture };
  });

  return (defeated) => {
    const next = findNextBoss(defeated);

    for (const { kind, item, picture } of bosses) {
      const isDefeated = defeated.includes(kind);

      item.dataset["state"] = isDefeated ? "defeated" : "waiting";
      item.toggleAttribute("data-next", kind === next);
      picture.alt = isDefeated ? `${nameOf(kind)}, fora de combate` : nameOf(kind);
    }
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
  const next = findPart("goal-next");
  const showRow = createBossRow(findPart("bosses"));
  const tell = createNews();
  let shown: readonly MiniBossKind[] | null = null;

  function showDefeated(defeated: readonly MiniBossKind[]): void {
    // Who enters in the middle of a match does not hear the old news.
    const news = shown === null ? null : describeNews(shown, defeated, nameOf);

    showRow(defeated);
    setText(title, findNextBoss(defeated) === null ? DONE_TITLE : TITLE);
    shown = defeated;

    if (news !== null) {
      tell(news);
    }
  }

  return {
    start() {
      shown = null;
      tell(START_NEWS);
    },
    show(defeated, meters) {
      if (shown?.length !== defeated.length) {
        showDefeated(defeated);
      }

      const boss = findNextBoss(defeated);

      setText(
        next,
        boss === null ? DONE_TEXT : `${nameOf(boss)}, ${GUARDED[boss]}: ${Math.round(meters)} m`,
      );
    },
  };
}
