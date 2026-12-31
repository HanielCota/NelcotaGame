import { floorHeightAt, type PaperBomb, pointAhead } from "@nelcota/game";
import type { InstancedMesh } from "three";

import { Copies } from "../../drawing/copies";
import { bodyMetersOf } from "../../enemies/enemy-looks";
import type { ShownEnemy } from "../../enemies/stance";
import { chanceOf, createPaperPaint } from "../paper-look";
import { createSealedSheet } from "../paper-shapes";

export type ShownBomb = PaperBomb & { readonly seconds: number };

/** Twenty of each one of four people. */
const MOST = 80;
const SIZE = 0.95;

/** It lies on the ground, with one side up so the camera sees the seal. */
const LIES = -Math.PI / 2 + 0.2;
const OVER_THE_GROUND = 0.07;
const WALL_HEIGHT = 1.1;

/** On a body, from one side to the other of where it was thrown from, in radians. */
const SPREAD = 1.5;
const ARRIVES_SECONDS = 0.14;
const FALLS_FROM = 1.3;

/** The sheets that wait for his fist, on the ground, on the walls and on the enemies. */
export function createWaitingBombs(): {
  readonly object: InstancedMesh;
  readonly show: (bombs: readonly ShownBomb[], enemies: readonly ShownEnemy[]) => void;
} {
  const copies = new Copies(createSealedSheet(), createPaperPaint(), MOST);

  return {
    object: copies.object,
    show(bombs, enemies) {
      copies.show(bombs, (each, bomb) => {
        const { id, x, z, heading, isOnWall, fuse, seconds } = bomb;
        const foe = enemies.find((enemy) => enemy.id === bomb.foe);
        const ground = floorHeightAt({ x, z });
        const chance = chanceOf(id);
        const left = 1 - Math.min(seconds / ARRIVES_SECONDS, 1);

        // Who is lit is about to disappear, and shows it.
        each.scale.setScalar(SIZE * (fuse === null ? 1 : 1.35));

        if (foe !== undefined) {
          const { radius, height } = bodyMetersOf(foe.kind);
          const side = heading + (chance - 0.5) * SPREAD * 2;
          const skin = pointAhead({ x, z }, side, radius + 0.06);

          each.position.set(skin.x, ground + height * (0.2 + chanceOf(id, 1) * 0.5), skin.z);
          each.rotation.set(-0.12, side, (chanceOf(id, 2) - 0.5) * 0.8);

          return;
        }

        each.position.set(
          x,
          ground + (isOnWall ? WALL_HEIGHT : OVER_THE_GROUND) + left * FALLS_FROM,
          z,
        );
        each.rotation.set(
          isOnWall ? 0 : LIES * (1 - left),
          isOnWall ? heading : (chance - 0.5) * 1.2,
          isOnWall ? (chance - 0.5) * 0.6 : 0,
        );
      });
    },
  };
}
