import {
  damageWith,
  type HeroKind,
  type Levels,
  numbersOfMove,
  priceOfLevel,
  TOP_LEVEL,
  UPGRADED_MOVES,
  type UpgradedMove,
  waitWith,
} from "@nelcota/game";

import { HERO_LOOKS } from "../heroes/hero-looks";
import { describeAmount, describeMeasure } from "../numbers";
import { findPart, setText } from "../page";

export interface UpgradesView {
  readonly hero: HeroKind;
  readonly levels: Levels;
  readonly coins: number;
  /** An upgrade is on its way to the server. */
  readonly isPaying: boolean;
}

export interface UpgradesPage {
  show: (view: UpgradesView) => void;
  /** The answer to an upgrade, in words. */
  tell: (text: string) => void;
}

interface Row {
  readonly input: HTMLInputElement;
  show: (view: UpgradesView) => void;
}

function createPart(tag: keyof HTMLElementTagNameMap, className: string): HTMLElement {
  const part = document.createElement(tag);

  part.className = className;

  return part;
}

/** One small block for each level. The words say the same to who does not see them. */
function createBlocks(): { blocks: HTMLElement; show: (level: number) => void } {
  const blocks = createPart("span", "blocks");
  const all = Array.from({ length: TOP_LEVEL }, () => document.createElement("i"));

  blocks.ariaHidden = "true";
  blocks.append(...all);

  return {
    blocks,
    show(level) {
      for (const [place, block] of all.entries()) {
        block.toggleAttribute("data-on", place < level);
        block.toggleAttribute("data-next", place === level);
      }
    },
  };
}

function createRow(move: UpgradedMove, onChoose: () => void): { row: HTMLElement } & Row {
  const row = document.createElement("label");
  const input = document.createElement("input");
  const icon = document.createElement("img");
  const name = createPart("span", "name");
  const words = createPart("span", "for-readers");
  const { blocks, show: showBlocks } = createBlocks();
  const price = createPart("span", "price");

  input.type = "radio";
  input.name = "upgrade-move";
  input.value = move;
  input.addEventListener("change", onChoose);
  icon.alt = "";
  icon.width = 192;
  icon.height = 192;
  row.append(input, icon, name, words, blocks, price);

  return {
    row,
    input,
    show({ hero, levels }) {
      const look = HERO_LOOKS[hero].moves[move];
      const level = levels[move];
      const cost = priceOfLevel(move, level + 1);

      icon.src = look.icon;
      setText(name, look.name);
      setText(words, `, nível ${level} de ${TOP_LEVEL}, `);
      showBlocks(level);
      setText(price, cost === null ? "Completo" : describeAmount(cost));
      price.toggleAttribute("data-coins", cost !== null);
    },
  };
}

/** A number of now and, if there is one more level, how it will be. */
function showChange(id: string, level: number, describeAt: (level: number) => string): void {
  setText(findPart(`${id}-now`), describeAt(level));
  findPart(`${id}-after`).hidden = level === TOP_LEVEL;
  setText(findPart(`${id}-next`), describeAt(Math.min(level + 1, TOP_LEVEL)));
}

function describeOffer(cost: number | null, coins: number): string {
  if (cost === null) {
    return "Este golpe já está no último nível.";
  }

  const missing = cost - coins;

  if (missing > 0) {
    return missing === 1 ? "Falta 1 moeda." : `Faltam ${describeAmount(missing)} moedas.`;
  }

  return "";
}

function showOffer({ hero, levels, coins, isPaying }: UpgradesView, move: UpgradedMove): void {
  const improve = findPart("improve");
  const level = levels[move];
  const cost = priceOfLevel(move, level + 1);
  const { damage, care = null, wait } = numbersOfMove(hero, move);
  const look = HERO_LOOKS[hero].moves[move];

  setText(findPart("upgrade-damage-name"), look.blow);
  findPart("upgrade-damage").hidden = damage === null;

  if (damage !== null) {
    showChange("upgrade-damage", level, (one) => describeMeasure(damageWith(one, damage)));
  }

  setText(findPart("upgrade-care-name"), look.care ?? "");
  findPart("upgrade-care").hidden = care === null;

  if (care !== null) {
    showChange("upgrade-care", level, (one) => describeMeasure(damageWith(one, care)));
  }

  findPart("upgrade-wait").hidden = wait === null;

  if (wait !== null) {
    showChange("upgrade-wait", level, (one) => `${describeMeasure(waitWith(one, wait))} s`);
  }

  setText(findPart("upgrade-need"), describeOffer(cost, coins));
  improve.hidden = cost === null;
  improve.ariaDisabled = String(isPaying || cost === null || cost > coins);
  setText(findPart("improve-price"), describeAmount(cost ?? 0));
}

/** The forge: every move of a hero, how good each one is, and what the next level of it gives. */
export function createUpgradesPage(
  onImprove: (move: UpgradedMove, level: number) => void,
): UpgradesPage {
  const improve = findPart("improve");
  const news = findPart("upgrade-news");
  let chosen: UpgradedMove = "swing";
  let shown: UpgradesView | null = null;

  function showChosen(): void {
    if (shown !== null) {
      showOffer(shown, chosen);
    }
  }

  const rows = UPGRADED_MOVES.map((move) =>
    createRow(move, () => {
      chosen = move;
      setText(news, "");
      showChosen();
    }),
  );

  findPart("upgrade-moves").append(...rows.map(({ row }) => row));

  for (const { input } of rows) {
    input.checked = input.value === chosen;
  }

  // It is never disabled for real, because it would lose the focus while the server answers.
  improve.addEventListener("click", () => {
    if (shown !== null && improve.ariaDisabled !== "true") {
      onImprove(chosen, shown.levels[chosen] + 1);
    }
  });

  return {
    show(view) {
      if (view.hero !== shown?.hero) {
        setText(news, "");
      }

      shown = view;

      for (const row of rows) {
        row.show(view);
      }

      showChosen();
    },
    tell(text) {
      setText(news, text);
    },
  };
}
