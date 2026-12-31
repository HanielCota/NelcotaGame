import { bossesOf, type BossKind, countChestnuts, isLastBoss, type Phase } from "@nelcota/game";

import { foeLookOf } from "../foes/foe-looks";
import { findPart, setText } from "../page";
import { describeHelp, describeRescue, fireName, type Rescue } from "../rebirth/rebirth-text";
import { createChestnutRow } from "./chestnut-row";
import { describeFinale, nameOfWaking, type SeenFinale } from "./finale-text";
import {
  describeGoal,
  describeNews,
  describeWay,
  findNextGoal,
  type Progress,
  type SunCount,
} from "./goal-text";
import { describePhase } from "./phase-words";

export interface Goal {
  /** Who has just entered a match hears the phase again. */
  start: () => void;
  show: (progress: Progress, now: GoalNow) => void;
}

/** What changes all the time. */
export interface GoalNow {
  /** To the next boss, the tree or the altar. */
  readonly meters: number;
  readonly finale: SeenFinale | null;
  readonly sun: SunCount;
  /** A friend on the ground comes before everything. */
  readonly rescue: Rescue | null;
}

/** If anything changed that is worth telling or drawing again. */
function hasNews(before: Progress | null, after: Progress): boolean {
  return (
    before?.phase !== after.phase ||
    before.finale !== after.finale ||
    before.losses !== after.losses ||
    before.sleep !== after.sleep ||
    before.defeatedBosses.length !== after.defeatedBosses.length ||
    before.freedTrees.length !== after.freedTrees.length
  );
}

/** What the picture of a boss tells. */
type BossState = "waiting" | "bound" | "defeated";

/** Without its boss, a tree may still be inside the bark. */
function stateOf(boss: BossKind, { defeatedBosses, freedTrees }: Progress): BossState {
  if (!defeatedBosses.includes(boss)) {
    return "waiting";
  }

  return isLastBoss(boss) || freedTrees.includes(boss) ? "defeated" : "bound";
}

const STATE_WORDS: Readonly<Record<BossState, string>> = {
  waiting: "",
  bound: ", fora de combate, com a árvore ainda presa",
  defeated: ", fora de combate",
};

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
    const { phase } = progress;
    const next = findNextGoal(progress);

    // Another phase may have other bosses.
    if (phase !== painted) {
      painted = phase;
      bosses = bossesOf(phase).map((kind) => createBossPicture(kind, phase));
      row.replaceChildren(...bosses.map(({ item }) => item));
    }

    for (const { kind, item, picture } of bosses) {
      const state = stateOf(kind, progress);

      item.dataset["state"] = state;
      item.toggleAttribute(
        "data-next",
        next !== null && next.kind !== "altar" && next.boss === kind,
      );
      picture.alt = `${foeLookOf(kind, phase).name}${STATE_WORDS[state]}`;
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
      words.toggleAttribute("data-name", text === nameOfWaking());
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
  const showChestnuts = createChestnutRow();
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
      call = `${describeRescue({ names: fresh })}! Vá até a ${fireName(rescue?.inFinale)}`;
      tell(call);
    }
  }

  function showProgress(progress: Progress): void {
    // Who enters in the middle of a match hears where they are, and not the old news.
    const news = shown === null ? describePhase(progress.phase) : describeNews(shown, progress);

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
    show(progress, { finale, meters, sun, rescue }) {
      if (hasNews(shown, progress)) {
        showProgress(progress);
      }

      const words = finale === null ? null : describeFinale(finale, meters);
      showChestnuts(countChestnuts(progress));
      showRescue(rescue);
      setText(
        title,
        rescue === null ? (words?.title ?? describeGoal(progress)) : describeRescue(rescue),
      );
      setText(
        next,
        rescue === null
          ? (words?.text ?? describeWay(progress, meters, sun))
          : describeHelp(rescue),
      );
    },
  };
}
