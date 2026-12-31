import { DodecahedronGeometry, InstancedMesh, Object3D } from "three";
import { mix, normalWorld, step, vec3 } from "three/tsl";
import { MeshBasicNodeMaterial } from "three/webgpu";

import { DRAW_ORDER } from "../../drawing/draw-order";
import { paint } from "../../drawing/paint/paint";
import type { EclipseMoment } from "./moments";

const STONES = 16;
const NEAREST = 0.8;
const FARTHEST = 1.75;
const HIGHEST = 1.1;

/** The angle between one and the next, so they never make a line. */
const GOLDEN_TURN = 2.39996;

export interface FloatingStones {
  /** Her feet are at its origin. */
  object: InstancedMesh;
  show: (moment: EclipseMoment) => void;
}

/** Little stones that leave the ground around her, while the light grows. */
export function createFloatingStones(): FloatingStones {
  const lit = normalWorld.dot(vec3(-0.4, 0.75, 0.5).normalize());
  const object = new InstancedMesh(
    new DodecahedronGeometry(0.1),
    new MeshBasicNodeMaterial({
      transparent: true, // only to be drawn after the night
      colorNode: mix(
        mix(paint("#4b3f6b"), paint("#85779f"), step(0.05, lit)),
        paint("#cdbfe6"),
        step(0.7, lit),
      ),
    }),
    STONES,
  );
  const stone = new Object3D();

  object.renderOrder = DRAW_ORDER.effect;
  object.frustumCulled = false;

  return {
    object,
    show({ seconds, stones, pulse }) {
      object.visible = stones > 0;

      for (let index = 0; index < STONES; index += 1) {
        const chance = (index * 0.618) % 1;
        const away = NEAREST + (FARTHEST - NEAREST) * ((index * 0.381) % 1);
        const angle = index * GOLDEN_TURN + seconds * 0.25;
        const height = stones * (0.25 + chance * (HIGHEST - 0.25));
        const bob = Math.sin(seconds * 5 + index) * 0.05 * stones + pulse * 0.06;

        stone.position.set(Math.sin(angle) * away, height + bob, Math.cos(angle) * away);
        stone.rotation.set(seconds * 2 + index, seconds * 1.4 * chance, index);
        stone.scale.setScalar((0.6 + chance * 0.8) * Math.min(stones * 4, 1) + 0.001);
        stone.updateMatrix();
        object.setMatrixAt(index, stone.matrix);
      }

      object.instanceMatrix.needsUpdate = true;
    },
  };
}
