import type { ScreenPoint } from "../floating-texts";
import { nameOfPlayer } from "../friends/friend-names";
import { findPart, setText } from "../page";
import { describeWaiter, type Waiter } from "./lobby-text";

interface Spot {
  object: HTMLElement;
  show: (waiter: Waiter | null, you: string) => void;
}

export interface Spots {
  show: (seats: readonly (Waiter | null)[], you: string) => void;
  /** Where the head of each one is in the window, in pixels. */
  place: (points: readonly ScreenPoint[]) => void;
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
  rename.ariaLabel = "Mudar apelido";
  rename.addEventListener("click", onRename);

  return rename;
}

function createSpot({ onInvite, onRename }: SpotActions): Spot {
  const object = document.createElement("li");
  const plate = document.createElement("div");
  const name = document.createElement("p");
  const state = document.createElement("p");
  const rename = createRename(onRename);
  const invite = document.createElement("button");
  const sign = document.createElement("span");

  plate.className = "plate";
  name.className = "title";
  state.className = "state";
  plate.append(name, state, rename);
  invite.className = "invite";
  invite.type = "button";
  sign.className = "sign";
  sign.ariaHidden = "true";
  invite.append(sign, "Convidar");
  invite.addEventListener("click", onInvite);
  object.append(plate, invite);

  return {
    object,
    show(waiter, you) {
      if (waiter !== null && document.activeElement === invite) {
        findPart("play").focus(); // a friend took this place, and the button is about to go
      }

      plate.hidden = waiter === null;
      invite.hidden = waiter !== null;

      if (waiter === null) {
        return;
      }

      rename.hidden = waiter.id !== you;
      setText(name, nameOfPlayer(waiter));
      setText(state, describeWaiter(waiter, waiter.id === you));
      object.dataset["set"] = String(!waiter.isAway && (waiter.isHost || waiter.isReady));
    },
  };
}

/** The plate over each person of the room, and a button in each empty place. */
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
    place(points) {
      for (const [index, { x, y }] of points.entries()) {
        const spot = spots[index];

        if (spot !== undefined) {
          spot.object.style.translate = `${x.toFixed(1)}px ${y.toFixed(1)}px`;
        }
      }
    },
  };
}
