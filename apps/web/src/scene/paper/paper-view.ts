import type { Group } from "three";

import { Pool } from "../drawing/pool";
import type { DrawnArrow } from "../ice/ice-arrow";
import type { ShownFight } from "../shown-fight";
import { createFlyingStars } from "./sheets/flying-stars";
import { createPaperButterflies } from "./sheets/paper-butterflies";
import { createPaperClones } from "./sheets/paper-clones";
import { createPaperSea } from "./sheets/paper-sea";
import { createWaitingBombs } from "./sheets/waiting-bombs";
import { createWhiteCocoon } from "./sheets/white-cocoon";

export interface PaperView {
  readonly show: (fight: ShownFight, seconds: number) => void;
  /** The stars, among everything that is in the air. */
  readonly showStars: (arrows: readonly DrawnArrow[], liftOf: (owner: string) => number) => void;
}

/** Draws every sheet that left the hands of somebody in one fight. */
export function createPaperView(parent: Group): PaperView {
  const stars = createFlyingStars();
  const butterflies = createPaperButterflies();
  const clones = createPaperClones();
  const bombs = createWaitingBombs();
  const cocoons = new Pool(parent, createWhiteCocoon);
  const seas = new Pool(parent, createPaperSea);

  parent.add(stars.object, butterflies.object, clones.object, bombs.object);

  return {
    show(fight, seconds) {
      const { enemies } = fight;

      butterflies.show(fight.butterflies, seconds);
      clones.show(fight.paperClones);
      bombs.show(fight.paperBombs, enemies);
      cocoons.show(fight.cocoons, (drawing, cocoon) => {
        drawing.show(
          cocoon,
          enemies.find(({ id }) => id === cocoon.foe),
        );
      });
      seas.show(fight.paperOceans, (drawing, ocean) => {
        drawing.show(ocean);
      });
    },
    showStars: stars.show,
  };
}
