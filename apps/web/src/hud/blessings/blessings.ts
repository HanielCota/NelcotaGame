import {
  type Blessing,
  BLESSINGS,
  type Gifts,
  levelIn,
  OFFER_SIZE,
  TOP_BLESSING,
} from "@nelcota/game";

import { findPart, setText } from "../page";
import { createBlessingIcon } from "./blessing-icon";
import { BLESSING_TEXTS, nameOfLevel } from "./blessing-texts";

interface Card {
  readonly object: HTMLButtonElement;
  readonly show: (blessing: Blessing, level: number) => void;
}

function createText(kind: string): HTMLElement {
  const text = document.createElement("span");

  text.className = kind;

  return text;
}

function createCard(place: number, onPick: (blessing: Blessing) => void): Card {
  const object = document.createElement("button");
  const icon = createBlessingIcon();
  const name = createText("name");
  const level = createText("level");
  const effect = createText("effect");
  const key = document.createElement("kbd");
  let shown: Blessing | null = null;

  object.type = "button";
  object.className = "blessing";
  key.className = "for-keys";
  key.textContent = String(place + 1);
  object.setAttribute("aria-keyshortcuts", key.textContent);
  key.ariaHidden = "true";
  object.append(icon.object, name, level, effect, key);

  // The mouse does not take the focus from the game, or the next Space would press this again.
  object.addEventListener("mousedown", (event) => {
    event.preventDefault();
  });
  object.addEventListener("click", () => {
    if (shown !== null) {
      onPick(shown);
    }
  });

  return {
    object,
    show(blessing, next) {
      const text = BLESSING_TEXTS[blessing];

      shown = blessing;
      icon.show(blessing);
      object.dataset["level"] = String(next);
      setText(name, text.name);
      setText(level, nameOfLevel(next));
      setText(effect, text.describe(next));
    },
  };
}

/** For who does not see the cards come. */
function tellOffer(offer: readonly Blessing[]): string {
  const names = offer.map((blessing, place) => `${place + 1}, ${BLESSING_TEXTS[blessing].name}`);

  return names.length === 0 ? "" : `Escolha uma bênção: ${names.join("; ")}.`;
}

/** What a defeated boss offers. The fight goes on behind it, and it waits as long as it takes. */
function createOffer(onPick: (blessing: Blessing) => void): (gifts: Gifts) => void {
  const panel = findPart("gift");
  const news = findPart("gift-news");
  const cards = Array.from({ length: OFFER_SIZE }, (_, place) => createCard(place, onPick));

  findPart("gift-cards").append(...cards.map(({ object }) => object));

  return (gifts) => {
    const { offer } = gifts;

    for (const [place, { object, show }] of cards.entries()) {
      const blessing = offer[place];

      object.hidden = blessing === undefined;

      if (blessing !== undefined) {
        show(blessing, levelIn(gifts, blessing) + 1);
      }
    }

    panel.hidden = offer.length === 0;
    setText(news, tellOffer(offer));
  };
}

/** The ones that the person has, over their health. The ring of each one fills with its level. */
function createOwned(): (gifts: Gifts) => void {
  const list = findPart("blessings");

  return (gifts) => {
    const owned = BLESSINGS.filter((blessing) => levelIn(gifts, blessing) > 0);

    list.replaceChildren(
      ...owned.map((blessing) => {
        const level = levelIn(gifts, blessing);
        const { name, describe, label, measure } = BLESSING_TEXTS[blessing];
        const line = document.createElement("li");
        const icon = createBlessingIcon();
        const text = createText("for-readers");
        const short = createText("short");
        const number = document.createElement("strong");

        icon.show(blessing);
        text.textContent = `${name}: ${describe(level)}`;
        number.textContent = measure(level);
        short.append(`${label} `, number);
        short.ariaHidden = "true";
        line.dataset["blessing"] = blessing;
        line.style.setProperty("--level", String(level / TOP_BLESSING));
        line.append(icon.object, text, short);

        return line;
      }),
    );
  };
}

export type ShowBlessings = (gifts: Gifts, picked: number | null) => void;

/** The choice of a new blessing and the ones of before. The place of a card may be picked by a key. */
export function createBlessings(onPick: (blessing: Blessing) => void): ShowBlessings {
  const showOffer = createOffer(onPick);
  const showOwned = createOwned();
  let shown: string | null = null;

  return (gifts, picked) => {
    const blessing = picked === null ? undefined : gifts.offer[picked];

    if (blessing !== undefined) {
      onPick(blessing);
    }

    // Every state of the match brings a new object, almost always with the same things.
    const text = [...gifts.taken, "", ...gifts.offer].join(" ");

    if (text === shown) {
      return;
    }

    shown = text;
    showOffer(gifts);
    showOwned(gifts);
  };
}
