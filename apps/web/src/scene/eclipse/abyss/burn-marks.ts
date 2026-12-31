import {
  ABYSS_FIRE,
  ENEMIES,
  floorHeightAt,
  isBurning,
  STEP_SECONDS,
  stepsIn,
} from "@nelcota/game";
import { PlaneGeometry } from "three";
import { float, instanceIndex, uniform } from "three/tsl";
import type { InstancedMesh } from "three/webgpu";

import { DRAW_ORDER } from "../../drawing/draw-order";
import { sizeOf } from "../../enemies/enemy-looks";
import { Marks, MOST_MARKED } from "../../enemies/marks";
import type { ShownEnemy } from "../../enemies/stance";
import { FACING_CAMERA } from "../../view/camera";
import { createBurnPaint } from "./abyss-paint";

const BODY_METERS = 1.25;
const SIZE = 0.27;

/** Where each flame holds on to the body: its angle, 0 to the camera, and its height, in shares. */
const PLACES = [
  { angle: -0.75, height: 0.62 },
  { angle: 0.15, height: 0.34 },
  { angle: 0.85, height: 0.74 },
  { angle: -0.2, height: 1 },
] as const;

/** They jump each time that they hurt, and this fast they are small again. */
const JUMP = 0.75;
const CALMS_PER_SECOND = 7;

/** They go out in the last moment, and not at once. */
const FADES_SECONDS = 0.25;

export interface BurnMarks {
  object: InstancedMesh;
  show: (enemies: readonly ShownEnemy[], time: number) => void;
}

/** How big the flames are, from the steps that the fire still has. */
function flareOf(burnSteps: number): number {
  const dropSteps = stepsIn(ABYSS_FIRE.secondsPerDrop);
  const sinceDrop = (dropSteps - 1 - ((burnSteps - 1) % dropSteps)) * STEP_SECONDS;
  const left = Math.min((burnSteps * STEP_SECONDS) / FADES_SECONDS, 1);

  return left * (1 + JUMP * Math.exp(-CALMS_PER_SECOND * sinceDrop));
}

/** The small flames of the abyss on who still burns. */
export function createBurnMarks(): BurnMarks {
  const age = uniform(0);
  const flames = new Marks(
    new PlaneGeometry(2, 2),
    createBurnPaint({ age, seed: float(instanceIndex).mul(2.3) }),
    MOST_MARKED * PLACES.length,
  );

  flames.object.renderOrder = DRAW_ORDER.effect;

  function burn(enemy: ShownEnemy): void {
    const { kind, x, z, height, burnSteps } = enemy;
    const size = sizeOf(kind);
    const floor = floorHeightAt({ x, z }) + height;
    const flare = SIZE * (0.75 + size * 0.25) * flareOf(burnSteps);

    for (const place of PLACES) {
      const away = ENEMIES[kind].radius * 0.95;

      flames.put(
        [
          x + Math.sin(place.angle) * away,
          floor + BODY_METERS * size * place.height,
          z + Math.cos(place.angle) * away,
        ],
        flare,
        FACING_CAMERA,
      );
    }
  }

  return {
    object: flames.object,
    show(enemies, time) {
      age.value = time;
      flames.start();

      for (const enemy of enemies) {
        if (isBurning(enemy) && enemy.action.kind !== "dying") {
          burn(enemy);
        }
      }

      flames.end();
    },
  };
}
