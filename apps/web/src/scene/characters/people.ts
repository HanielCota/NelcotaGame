import { type GroundPoint, HEROES, type HeroKind, metersBetween, type Player } from "@nelcota/game";
import { Group } from "three";

import { restWhileHidden } from "../drawing/rest-while-hidden";
import type { StrikeEffect } from "../strikes/strike-effect";
import { createStrikes } from "../strikes/strikes";
import { type AilmentView, createAilmentViewMaker } from "./ailments/ailment-view";
import type { CreateCharacter } from "./cast";
import type { Character } from "./character";
import type { Pose } from "./pose";

/** Somebody who plays, at the moment of the picture. */
export type ShownPerson = Pose &
  Pick<Player, "outfit" | "unarmedSteps"> & {
    id: string;
  };

/** Without the strikes, only the body moves. */
type DrawnPerson = ShownPerson & { readonly hasStrikes: boolean };

interface Figure {
  hero: HeroKind;
  character: Character;
  strikes: StrikeEffect;
  ailment: AilmentView;
  object: Group;
}

export interface People {
  object: Group;
  /** Each one looks at the closest danger. */
  show: (people: readonly DrawnPerson[], dangers: readonly GroundPoint[], seconds: number) => void;
  /** Everybody celebrates. */
  cheer: () => void;
  /** The body of somebody who is on the screen. */
  find: (id: string) => Character | undefined;
}

/** Farther than this nothing is worth a look, in meters. */
const SEEN_METERS = 9;

function closestTo(person: GroundPoint, dangers: readonly GroundPoint[]): GroundPoint | null {
  let closest: GroundPoint | null = null;
  let closestMeters = SEEN_METERS;

  for (const danger of dangers) {
    const meters = metersBetween(person, danger);

    if (meters < closestMeters) {
      closest = danger;
      closestMeters = meters;
    }
  }

  return closest;
}

/** Everybody of the match. Who enters takes the body of who left, if there is one of the same hero. */
export function createPeople(createCharacter: CreateCharacter): People {
  const object = new Group();
  const figures = new Map<string, Figure>();
  const free: Figure[] = [];
  const createAilmentView = createAilmentViewMaker();

  function createFigure(hero: HeroKind): Figure {
    const character = createCharacter(hero);
    const strikes = createStrikes(hero, character);
    const ailment = createAilmentView();
    const figure = { hero, character, strikes, ailment, object: new Group() };

    figure.object.add(character.object, restWhileHidden(strikes.object), ailment.object);
    object.add(restWhileHidden(figure.object));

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
    show(people, dangers, seconds) {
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
        figure.character.show(person, seconds, closestTo(person, dangers));
        figure.strikes.object.visible = person.hasStrikes;

        if (person.hasStrikes) {
          figure.strikes.show(person, seconds);
        }

        figure.ailment.show(person, seconds);
      }
    },
    cheer() {
      for (const { character } of figures.values()) {
        character.cheer();
      }
    },
    find: (id) => figures.get(id)?.character,
  };
}
