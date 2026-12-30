import type { HeroKind } from "@nelcota/game";

import { HERO_LOOKS } from "../heroes/hero-looks";
import { setText } from "../page";
import { type Named, nameOfFriend } from "./friend-names";

type Friend = Named & { readonly hero: HeroKind; readonly isAway: boolean };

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
  let shown: HeroKind | null = null;

  name.className = "title";
  role.frame.classList.add("role");
  object.append(name, role.frame, face.frame);

  return {
    object,
    show(friend) {
      setText(name, nameOfFriend(friend));

      if (friend.hero === shown) {
        return;
      }

      const look = HERO_LOOKS[friend.hero];

      shown = friend.hero;
      face.picture.src = look.portrait;
      role.picture.src = look.icon;
      role.picture.alt = look.role;
    },
  };
}

/** The face, the class and the name of each friend, under the map. */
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
