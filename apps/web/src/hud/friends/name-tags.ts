import type { ScreenPoint } from "../floating-texts";
import { setCover, setGone, setShare, setText } from "../page";
import { type Named, nameOfFriend } from "./friend-names";

export interface NameTag extends Named {
  isAway: boolean;
  isDown: boolean;
  /** How much health is left, from 0 to 1. */
  share: number;
  /** How much of it the falls took for the rest of the phase. */
  gone: number;
  /** How much of it a barrier covers. */
  cover: number;
  place: ScreenPoint;
}

interface Tag {
  object: HTMLElement;
  name: HTMLElement;
}

function createTag(): Tag {
  const object = document.createElement("div");
  const name = document.createElement("p");
  const bar = document.createElement("div");
  const left = document.createElement("div");

  name.className = "title";
  bar.className = "bar";
  left.className = "left";
  bar.append(left);
  object.append(name, bar);

  return { object, name };
}

/** The name and the health of each friend, over their head. */
export function createNameTags(layer: HTMLElement): (friends: readonly NameTag[]) => void {
  const tags = new Map<string, Tag>();

  return (friends) => {
    for (const [id, { object }] of tags) {
      if (!friends.some((friend) => friend.id === id)) {
        object.remove();
        tags.delete(id);
      }
    }

    for (const friend of friends) {
      const { id, share, gone, cover, place } = friend;
      const tag = tags.get(id) ?? createTag();

      if (!tags.has(id)) {
        tags.set(id, tag);
        layer.append(tag.object);
      }

      setText(tag.name, nameOfFriend(friend));
      tag.object.toggleAttribute("data-down", friend.isDown);
      setShare(tag.object, share);
      setGone(tag.object, gone);
      setCover(tag.object, cover);
      tag.object.style.translate = `${place.x.toFixed(1)}px ${place.y.toFixed(1)}px`;
    }
  };
}
