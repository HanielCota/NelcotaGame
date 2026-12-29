import { setText } from "../page";
import { type Named, nameOfFriend } from "./friend-names";
import { SWORDSWOMAN } from "./hero-looks";

type Friend = Named & { readonly isAway: boolean };

interface Line {
  object: HTMLElement;
  name: HTMLElement;
}

function createPicture(source: string, meaning: string): HTMLElement {
  const frame = document.createElement("span");
  const picture = document.createElement("img");

  frame.className = "ring";
  picture.src = source;
  picture.alt = meaning;
  frame.append(picture);

  return frame;
}

function createLine(): Line {
  const object = document.createElement("li");
  const name = document.createElement("span");
  const face = createPicture(SWORDSWOMAN.portrait, "");
  const role = createPicture(SWORDSWOMAN.icon, SWORDSWOMAN.role);

  name.className = "title";
  role.classList.add("role");
  object.append(name, role, face);

  return { object, name };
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

      setText(line.name, nameOfFriend(friend));
    }

    for (const { object } of lines.splice(friends.length)) {
      object.remove();
    }
  };
}
