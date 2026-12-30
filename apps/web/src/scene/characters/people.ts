import { HEROES, type HeroKind, type OutfitName } from "@nelcota/game";
import { Group } from "three";

import type { StrikeEffect } from "../strikes/strike-effect";
import { createStrikes } from "../strikes/strikes";
import type { CreateCharacter } from "./cast";
import type { Character } from "./character";
import type { Pose } from "./pose";

/** Somebody who plays, at the moment of the picture. */
export type ShownPerson = Pose & { id: string; outfit: OutfitName | null };

interface Figure {
  hero: HeroKind;
  character: Character;
  strikes: StrikeEffect;
  object: Group;
}

export interface People {
  object: Group;
  show: (people: readonly ShownPerson[], seconds: number) => void;
  /** The body of somebody who is on the screen. */
  find: (id: string) => Character | undefined;
}

/** Everybody of the match. Who enters takes the body of who left, if there is one of the same hero. */
export function createPeople(createCharacter: CreateCharacter): People {
  const object = new Group();
  const figures = new Map<string, Figure>();
  const free: Figure[] = [];

  function createFigure(hero: HeroKind): Figure {
    const character = createCharacter(hero);
    const strikes = createStrikes(character.swords);
    const figure = { hero, character, strikes, object: new Group() };

    figure.object.add(character.object, strikes.object);
    object.add(figure.object);

    return figure;
  }

  function release(people: readonly ShownPerson[]): void {
    for (const [id, figure] of figures) {
      if (!people.some((person) => person.id === id && person.hero === figure.hero)) {
        figure.object.visible = false;
        figures.delete(id);
        free.push(figure);
      }
    }
  }

  function takeFree(hero: HeroKind): Figure | undefined {
    const place = free.findIndex((figure) => figure.hero === hero);

    return place === -1 ? undefined : free.splice(place, 1)[0];
  }

  // One of each exists from the start, so its paint is ready before anybody chooses it.
  free.push(...HEROES.map(createFigure));

  return {
    object,
    show(people, seconds) {
      release(people);

      for (const { object: unused } of free) {
        unused.visible = false;
      }

      for (const person of people) {
        const { id, hero, outfit } = person;
        const figure = figures.get(id) ?? takeFree(hero) ?? createFigure(hero);

        figures.set(id, figure);
        figure.object.visible = true;
        figure.character.wear(outfit);
        figure.character.show(person, seconds);
        figure.strikes.show(person, seconds);
      }
    },
    find: (id) => figures.get(id)?.character,
  };
}
