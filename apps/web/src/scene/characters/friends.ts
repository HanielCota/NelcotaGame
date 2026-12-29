import { Group } from "three";

import type { StrikeEffect } from "../strikes/strike-effect";
import { createStrikes } from "../strikes/strikes";
import type { Character } from "./heroine";
import type { Pose } from "./pose";

/** Somebody else who plays, at the moment of the picture. */
export type ShownFriend = Pose & { id: string };

interface Figure {
  character: Character;
  strikes: StrikeEffect;
  object: Group;
}

export interface Friends {
  object: Group;
  show: (friends: readonly ShownFriend[], seconds: number) => void;
  /** The body of a friend who is on the screen. */
  find: (id: string) => Character | undefined;
}

/** The other people of the match. Who enters takes the body of who left, if there is one. */
export function createFriends(createHeroine: () => Character): Friends {
  const object = new Group();
  const figures = new Map<string, Figure>();
  const free: Figure[] = [];

  function createFigure(): Figure {
    const character = createHeroine();
    const strikes = createStrikes(character.swords);
    const figure = { character, strikes, object: new Group() };

    figure.object.add(character.object, strikes.object);
    object.add(figure.object);

    return figure;
  }

  function release(friends: readonly ShownFriend[]): void {
    for (const [id, figure] of figures) {
      if (!friends.some((friend) => friend.id === id)) {
        figure.object.visible = false;
        figures.delete(id);
        free.push(figure);
      }
    }
  }

  return {
    object,
    show(friends, seconds) {
      release(friends);

      for (const friend of friends) {
        const figure = figures.get(friend.id) ?? free.pop() ?? createFigure();

        figures.set(friend.id, figure);
        figure.object.visible = true;
        figure.character.show(friend, seconds);
        figure.strikes.show(friend, seconds);
      }
    },
    find: (id) => figures.get(id)?.character,
  };
}
