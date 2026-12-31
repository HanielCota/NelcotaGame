import type { HeroKind } from "@nelcota/game";

import { HERO_LOOKS } from "../heroes/hero-looks";
import { setCover, setGone, setShare, setText } from "../page";
import { type Named, nameOfFriend } from "./friend-names";

interface Friend extends Named {
  readonly hero: HeroKind;
  readonly isAway: boolean;
  readonly isDown: boolean;
  /** How much health is left, from 0 to 1. */
  readonly share: number;
  /** How much of it the falls took for the rest of the phase. */
  readonly gone: number;
  /** How much of it a barrier covers. */
  readonly cover: number;
}

interface Line {
  object: HTMLElement;
  show: (friend: Friend) => void;
}

interface Picture {
  frame: HTMLElement;
  picture: HTMLImageElement;
}

function createPicture(): Picture {
  const frame = document.createElement("span");
  const picture = document.createElement("img");

  frame.className = "ring";
  picture.alt = "";
  frame.append(picture);

  return { frame, picture };
}

function createLine(): Line {
  const object = document.createElement("li");
  const name = document.createElement("span");
  const face = createPicture();
  const role = createPicture();
  const bar = document.createElement("span");
  const left = document.createElement("span");
  let shown: HeroKind | null = null;

  name.className = "title";
  role.frame.classList.add("role");
  bar.className = "bar";
  left.className = "left";
  bar.append(left);
  face.frame.append(role.frame);
  object.append(face.frame, name, bar);

  return {
    object,
    show(friend) {
      setText(name, nameOfFriend(friend));
      object.toggleAttribute("data-down", friend.isDown);
      setShare(object, friend.share);
      setGone(object, friend.gone);
      setCover(object, friend.cover);

      if (friend.hero === shown) {
        return;
      }

      const look = HERO_LOOKS[friend.hero];

      shown = friend.hero;
      object.style.setProperty("--hero", look.color);
      face.picture.src = look.portrait;
      role.picture.src = look.icon;
      role.picture.alt = look.role;
    },
  };
}

/** The face, the class, the name and the health of each friend, in a corner of the screen. */
export function createParty(list: HTMLElement): (friends: readonly Friend[]) => void {
  const lines: Line[] = [];

  return (friends) => {
    for (const [index, friend] of friends.entries()) {
      const line = lines[index] ?? createLine();

      if (lines[index] === undefined) {
        lines.push(line);
        list.append(line.object);
      }

      line.show(friend);
    }

    for (const { object } of lines.splice(friends.length)) {
      object.remove();
    }
  };
}
