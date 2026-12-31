import {
  bossesOf,
  type BossKind,
  countChestnuts,
  isLastBoss,
  type Phase,
  type Surroundings,
} from "@nelcota/game";

import { foeLookOf } from "../foes/foe-looks";
import { findPart, setText } from "../page";
import { describeHelp, describeRescue, type Rescue } from "../rebirth/rebirth-text";
import { createChestnutRow } from "./chestnut-row";
import {
  describeFinale,
  type GoalWords,
  momentOf,
  nameOfWaking,
  type SeenFinale,
} from "./finale-text";
import { describeNews, describeRest, findNextBoss, type Progress } from "./goal-text";
import { describeAltar, describeGuard, describePhase } from "./phase-words";

/** How far everybody is, as the match tells it. */
export interface GoalMatch extends Pick<Surroundings, "phase" | "defeatedBosses"> {
  /** How many times this phase already started again. */
  readonly losses: number;
  readonly finale: SeenFinale | null;
}

export interface Goal {
  /** Who has just entered a match hears the phase again. */
  start: () => void;
  /** The meters go to the next boss, or to the altar. A friend on the ground comes before it. */
  show: (match: GoalMatch, meters: number, rescue: Rescue | null) => void;
}

function describeGoal(match: GoalMatch, meters: number): GoalWords {
  const { phase, finale } = match;
  const words = finale === null ? null : describeFinale(finale, meters);

  if (words !== null) {
    return words;
  }

  const boss = findNextBoss(match);

  if (boss === null) {
    return { title: `Fase ${phase} vencida`, text: describeRest(phase) };
  }

  const { name } = foeLookOf(boss, phase);

  return {
    title: `Fase ${phase}: derrote ${isLastBoss(boss) ? `o ${name}` : "os chefes"}`,
    text: `${name}, ${describeGuard(phase, boss)}: ${Math.round(meters)} m`,
  };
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
function createNews(): (text: string) => void {
  const news = findPart("news");

  news.addEventListener("animationend", () => {
    news.replaceChildren();
  });

  return (text) => {
    const words = document.createElement("span");

    words.textContent = text;
    words.toggleAttribute("data-name", text === nameOfWaking());
    news.replaceChildren(words); // a new element starts the animation again
  };
}

/** What everybody has to do in the match, who is missing and where the next one is. */
export function createGoal(): Goal {
  const title = findPart("goal-title");
  const count = findPart("goal-count");
  const next = findPart("goal-next");
  const showRow = createBossRow(findPart("bosses"));
  const showChestnuts = createChestnutRow();
  const tell = createNews();
  let shown: Progress | null = null;
  let isRescuing = false;

  /** Said once, when the first friend falls. */
  function showRescue(rescue: Rescue | null, phase: Phase): void {
    if (rescue !== null && !isRescuing) {
      tell(`${describeRescue(rescue)}! Vá ${describeAltar(phase).to}`);
    }

    isRescuing = rescue !== null;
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
      isRescuing = false;
    },
    show(match, meters, rescue) {
      const { phase, defeatedBosses, losses } = match;
      const finale = match.finale === null ? null : momentOf(match.finale);
      const progress = { phase, defeatedBosses, losses, finale };
      const words = describeGoal(match, meters);
      const isNews =
        shown?.phase !== phase ||
        shown.losses !== losses ||
        shown.finale !== finale ||
        shown.defeatedBosses.length !== defeatedBosses.length;

      if (isNews) {
        showProgress(progress);
      }

      showChestnuts(countChestnuts(match));
      showRescue(rescue, phase);
      setText(title, rescue === null ? words.title : describeRescue(rescue));
      setText(next, rescue === null ? words.text : describeHelp(rescue));
    },
  };
}
