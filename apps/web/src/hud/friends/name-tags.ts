import type { ScreenPoint } from "../floating-texts";
import { setText } from "../page";
import { nameOfPlayer } from "./friend-names";

export interface NameTag {
  id: string;
  isAway: boolean;
  /** How much health is left, from 0 to 1. */
  share: number;
  place: ScreenPoint;
}

const AWAY = "voltando…";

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

    for (const { id, isAway, share, place } of friends) {
      const tag = tags.get(id) ?? createTag();

      if (!tags.has(id)) {
        tags.set(id, tag);
        layer.append(tag.object);
      }

      setText(tag.name, isAway ? `${nameOfPlayer(id)} (${AWAY})` : nameOfPlayer(id));
      tag.object.style.setProperty("--share", share.toFixed(3));
      tag.object.style.translate = `${place.x.toFixed(1)}px ${place.y.toFixed(1)}px`;
    }
  };
}
