import { OUTFITS } from "@nelcota/game";

import { describeAmount } from "../numbers";
import { findPart, setText } from "../page";
import { type Good, lookOf, offerOf, type Order, type ShopView } from "./shop-text";

const COUNTER: readonly Good[] = [...OUTFITS, "cajuina"];

export interface ShopPage {
  show: (view: ShopView) => void;
  /** The answer to an order, in words. */
  tell: (text: string) => void;
}

interface Card {
  readonly object: HTMLElement;
  readonly input: HTMLInputElement;
  show: (view: ShopView) => void;
}

function createText(className: string): HTMLElement {
  const part = document.createElement("span");

  part.className = className;

  return part;
}

function createCard(good: Good, onChoose: () => void): Card {
  const { name, about, art, color } = lookOf(good);
  const object = document.createElement("label");
  const input = document.createElement("input");
  const picture = createText("picture");
  const image = document.createElement("img");
  const title = createText("name");
  const more = createText("about");
  const state = createText("state");

  input.type = "radio";
  input.name = "good";
  input.value = good;
  input.addEventListener("change", onChoose);
  image.src = art;
  image.alt = "";
  image.loading = "lazy";
  picture.append(image);
  title.textContent = name;
  more.textContent = about;
  object.style.setProperty("--good", color);
  object.append(input, picture, title, more, state);

  return {
    object,
    input,
    show(view) {
      const offer = offerOf(good, view);

      setText(state, offer.state ?? describeAmount(offer.price ?? 0));
      state.toggleAttribute("data-coins", offer.state === null);
    },
  };
}

function findImage(id: string): HTMLImageElement {
  const image = findPart(id);

  if (!(image instanceof HTMLImageElement)) {
    throw new Error(`The part "${id}" of the page is not a picture.`);
  }

  return image;
}

/** The big picture of what is chosen, and what may be done with it. */
function createOffer(onOrder: (order: Order) => void): (good: Good, view: ShopView) => void {
  const box = findPart("offer");
  const art = findImage("offer-art");
  const buy = findPart("buy");
  const price = findPart("buy-price");
  let order: Order | null = null;
  let drawn: Good | null = null;

  // It is never disabled for real, because it would lose the focus while the server answers.
  buy.addEventListener("click", () => {
    if (order !== null && buy.ariaDisabled !== "true") {
      onOrder(order);
    }
  });

  return (good, view) => {
    const offer = offerOf(good, view);

    order = offer.deed?.order ?? null;

    if (good !== drawn) {
      const look = lookOf(good);

      drawn = good;
      art.src = look.art;
      box.dataset["good"] = good;
      box.style.setProperty("--good", look.color);
      setText(findPart("offer-name"), look.name);
      setText(findPart("offer-about"), look.about);
    }

    buy.hidden = offer.deed === null;
    buy.ariaDisabled = String(view.isPaying || (offer.price ?? 0) > view.coins);
    setText(findPart("buy-text"), offer.deed?.text ?? "");
    price.hidden = offer.price === null;
    setText(findPart("buy-amount"), describeAmount(offer.price ?? 0));
    setText(findPart("shop-need"), offer.note);
  };
}

/** The stall: everything that it sells, and the chosen one up close. */
export function createShopPage(onOrder: (order: Order) => void): ShopPage {
  const news = findPart("shop-news");
  const showOffer = createOffer(onOrder);
  let chosen: Good = "saoJoao";
  let shown: ShopView | null = null;

  const cards = COUNTER.map((good) =>
    createCard(good, () => {
      chosen = good;
      setText(news, "");

      if (shown !== null) {
        showOffer(good, shown);
      }
    }),
  );

  findPart("goods").append(...cards.map(({ object }) => object));

  for (const { input } of cards) {
    input.checked = input.value === chosen;
  }

  return {
    show(view) {
      shown = view;

      for (const card of cards) {
        card.show(view);
      }

      showOffer(chosen, view);
    },
    tell(text) {
      setText(news, text);
    },
  };
}
