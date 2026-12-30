import { HERO_LOOKS } from "../heroes/hero-looks";
import { artOf } from "../heroes/outfit-looks";
import { findPart, setText } from "../page";
import { describeWaiter, type Waiter } from "./lobby-text";

interface Spot {
  object: HTMLElement;
  show: (waiter: Waiter | null, you: string) => void;
}

export interface Spots {
  show: (seats: readonly (Waiter | null)[], you: string) => void;
}

interface SpotActions {
  onInvite: () => void;
  /** The person of this page wants another name. */
  onRename: () => void;
}

/** It covers the whole plate, because the pencil alone is small for a finger. */
function createRename(onRename: () => void): HTMLElement {
  const rename = document.createElement("button");

  rename.className = "rename";
  rename.type = "button";
  rename.ariaLabel = "Mudar nome";
  rename.addEventListener("click", onRename);

  return rename;
}

function createInviteButton(onInvite: () => void): HTMLElement {
  const invite = document.createElement("button");
  const sign = document.createElement("span");

  invite.className = "invite";
  invite.type = "button";
  sign.className = "sign";
  sign.ariaHidden = "true";
  invite.append(sign, "Convidar");
  invite.addEventListener("click", onInvite);

  return invite;
}

/** The hero of somebody, in front of a flag of its color. */
function createPicture(): { box: HTMLElement; picture: HTMLImageElement } {
  const box = document.createElement("div");
  const picture = document.createElement("img");

  box.className = "picture";
  box.append(picture);

  return { box, picture };
}

function createSpot({ onInvite, onRename }: SpotActions): Spot {
  const object = document.createElement("li");
  const plate = document.createElement("div");
  const name = document.createElement("p");
  const state = document.createElement("p");
  const rename = createRename(onRename);
  const invite = createInviteButton(onInvite);
  const { box, picture } = createPicture();
  let drawn = "";

  plate.className = "plate";
  name.className = "name";
  state.className = "state";
  plate.append(name, state, rename);
  object.append(box, plate, invite);

  return {
    object,
    show(waiter, you) {
      if (waiter !== null && document.activeElement === invite) {
        findPart("play").focus(); // a friend took this place, and the button is about to go
      }

      plate.hidden = waiter === null;
      box.hidden = waiter === null;
      invite.hidden = waiter !== null;
      object.toggleAttribute("data-free", waiter === null);

      if (waiter === null) {
        return;
      }

      const { color, role } = HERO_LOOKS[waiter.hero];
      const art = artOf(waiter.hero, waiter.outfit);

      if (art !== drawn) {
        drawn = art;
        object.dataset["wears"] = waiter.hero;
        object.style.setProperty("--hero", color);
        picture.src = art;
        picture.alt = role;
      }

      rename.hidden = waiter.id !== you;
      setText(name, waiter.nickname);
      setText(state, describeWaiter(waiter, waiter.id === you));
      object.dataset["set"] = String(!waiter.isAway && (waiter.isHost || waiter.isReady));
    },
  };
}

/** A flag for each person of the room, and a button in each empty place. */
export function createSpots(list: HTMLElement, actions: SpotActions): Spots {
  const spots: Spot[] = [];

  return {
    show(seats, you) {
      for (const [index, waiter] of seats.entries()) {
        const spot = spots[index] ?? createSpot(actions);

        if (spots[index] === undefined) {
          spots.push(spot);
          list.append(spot.object);
        }

        spot.show(waiter, you);
      }
    },
  };
}
