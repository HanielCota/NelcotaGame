import { floorHeightAt } from "@nelcota/game";
import { Group } from "three";

import { createBird } from "./bird";
import { createCat } from "./cat";
import { CAT_LOOKS } from "./cat-looks";
import type { PetPlace } from "./chase";

const BIRD_SCALE = 1.15;
const CAT_SCALE = 1.3;

/** The order in which everybody shows the two cats. */
export const CATS = ["black", "tuxedo"] as const;

/** Their steps do not match, in seconds. */
const STEP_APART = 0.13;

/** Where one of them is, and how much of its size it has when it comes out of a hole. */
export type PetStep = PetPlace & { readonly size?: number };

export interface Troupe {
  readonly object: Group;
  /** The laugh goes from 0 to 1. Null when he is not here. */
  showBird: (place: PetStep | null, time: number, laugh: number) => void;
  /** The leap goes from 0 to 1. */
  showCat: (index: number, place: PetStep | null, moves: { time: number; leap: number }) => void;
}

function put(pet: Group, place: PetStep | null, scale: number): void {
  pet.visible = place !== null;

  if (place === null) {
    return;
  }

  const { x, z, height, heading, size = 1 } = place;

  pet.position.set(x, floorHeightAt({ x, z }) + height, z);
  pet.rotation.order = "YXZ";
  pet.rotation.y = heading;
  pet.scale.setScalar(scale * size);
}

/** Riquinho and the two cats, wherever a scene needs them. */
export function createTroupe(): Troupe {
  const bird = createBird();
  const cats = CATS.map((name) => createCat(CAT_LOOKS[name]));
  const object = new Group().add(bird.object, ...cats.map((cat) => cat.object));

  return {
    object,
    showBird(place, time, laugh) {
      bird.move(time, laugh);
      put(bird.object, place, BIRD_SCALE);
    },
    showCat(index, place, { time, leap }) {
      const cat = cats[index];

      if (cat === undefined) {
        return;
      }

      cat.move(time + index * STEP_APART, leap);
      put(cat.object, place, CAT_SCALE);
    },
  };
}
