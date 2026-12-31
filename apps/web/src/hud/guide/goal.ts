import { bossesOf, type BossKind, isLastBoss, nextPhase, type Phase } from "@nelcota/game";

import { foeLookOf } from "../foes/foe-looks";
import { findPart, setText } from "../page";
import { describeHelp, describeRescue, type Rescue } from "../rebirth/rebirth-text";
import { describeNews, findNextBoss, type Progress } from "./goal-text";
import { describeGuard, describePhase } from "./phase-words";

const DONE_TITLE = "O sertão está livre";
const DONE_TEXT = "Para jogar de novo, abra o menu e saia da partida.";
const REST_TEXT = "A próxima fase já vai começar.";

export interface Goal {
  /** Who has just entered a match hears the phase again. */
  start: () => void;
  /** The meters go to the next boss. A friend on the ground comes before it. */
  show: (progress: Progress, meters: number, rescue: Rescue | null) => void;
}

function titleOf(progress: Progress): string {
  const { phase } = progress;

  const boss = findNextBoss(progress);

  if (boss === null) {
    return nextPhase(phase) === null ? DONE_TITLE : `Fase ${phase} vencida`;
  }

  return isLastBoss(boss)
    ? `Fase ${phase}: derrote o ${foeLookOf(boss, phase).name}`
    : `Fase ${phase}: derrote os chefes`;
}

function describeWay(progress: Progress, meters: number): string {
  const boss = findNextBoss(progress);

  if (boss !== null) {
    const { name } = foeLookOf(boss, progress.phase);

    return `${name}, ${describeGuard(progress.phase, boss)}: ${Math.round(meters)} m`;
  }

  return nextPhase(progress.phase) === null ? DONE_TEXT : REST_TEXT;
}

interface BossPicture {
  readonly kind: BossKind;
  readonly item: HTMLLIElement;
  readonly picture: HTMLImageElement;
}

function createBossPicture(kind: BossKind, phase: Phase): BossPicture {
  const item = document.createElement("li");
  const picture = document.createElement("img");

  item.className = "ring";
  picture.width = 192;
  picture.height = 192;
  picture.src = foeLookOf(kind, phase).picture;
  item.append(picture);

  return { kind, item, picture };
}

/** The pictures of everybody to defeat. The styles read `data-state`. */
function createBossRow(row: HTMLElement): (progress: Progress) => void {
  let bosses: readonly BossPicture[] = [];
  let painted: Phase | null = null;

  return (progress) => {
    const { phase, defeatedBosses } = progress;
    const next = findNextBoss(progress);

    // Another phase may have other bosses.
    if (phase !== painted) {
      painted = phase;
      bosses = bossesOf(phase).map((kind) => createBossPicture(kind, phase));
      row.replaceChildren(...bosses.map(({ item }) => item));
    }

    for (const { kind, item, picture } of bosses) {
      const isDefeated = defeatedBosses.includes(kind);
      const { name } = foeLookOf(kind, phase);

      item.dataset["state"] = isDefeated ? "defeated" : "waiting";
      item.toggleAttribute("data-next", kind === next);
      picture.alt = isDefeated ? `${name}, fora de combate` : name;
    }
  };
}

/** Big words that go away by themselves. Whoever listens to the page hears them too. */
function createNews(): { tell: (text: string) => void; takeBack: (text: string) => void } {
  const news = findPart("news");

  news.addEventListener("animationend", () => {
    news.replaceChildren();
  });

  return {
    tell(text) {
      const words = document.createElement("span");

      words.textContent = text;
      news.replaceChildren(words); // a new element starts the animation again
    },
    /** Other news may already be in its place, and stay. */
    takeBack(text) {
      if (news.textContent === text) {
        news.replaceChildren();
      }
    },
  };
}

/** What everybody has to do in the match, who is missing and where the next one is. */
export function createGoal(): Goal {
  const title = findPart("goal-title");
  const count = findPart("goal-count");
  const next = findPart("goal-next");
  const showRow = createBossRow(findPart("bosses"));
  const { tell, takeBack } = createNews();
  let shown: Progress | null = null;
  /** The last thing said about who is on the ground, and everybody that it was said of. */
  let call = "";
  let called: readonly string[] = [];

  /** Said once for each friend who falls, and only while somebody can still help. */
  function showRescue(rescue: Rescue | null): void {
    const names = rescue?.names ?? [];
    const fresh = names.filter((name) => !called.includes(name));

    called = names;

    if (rescue === null && call !== "") {
      takeBack(call);
      call = "";
    }

    if (fresh.length > 0) {
      call = `${describeRescue({ names: fresh })}! Vá até a fogueira da vila`;
      tell(call);
    }
  }

  function showProgress(progress: Progress): void {
    // Who enters in the middle of a match hears where they are, and not the old news.
    const news =
      shown === null
        ? describePhase(progress.phase)
        : describeNews(shown, progress, (boss) => foeLookOf(boss, progress.phase).name);

    showRow(progress);
    setText(count, `${progress.defeatedBosses.length}/${bossesOf(progress.phase).length}`);
    shown = progress;

    if (news !== null) {
      tell(news);
    }
  }

  return {
    start() {
      shown = null;
      call = "";
      called = [];
    },
    show({ phase, defeatedBosses, losses }, meters, rescue) {
      const progress = { phase, defeatedBosses, losses };
      const isNews =
        shown?.phase !== phase ||
        shown.losses !== losses ||
        shown.defeatedBosses.length !== defeatedBosses.length;

      if (isNews) {
        showProgress(progress);
      }

      showRescue(rescue);
      setText(title, rescue === null ? titleOf(progress) : describeRescue(rescue));
      setText(next, rescue === null ? describeWay(progress, meters) : describeHelp(rescue));
    },
  };
}
