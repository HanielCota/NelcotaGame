import { type Butterfly, floorHeightAt, STEP_SECONDS } from "@nelcota/game";
import {
  hash,
  instanceIndex,
  positionGeometry,
  positionLocal,
  sin,
  uniform,
  vec3,
} from "three/tsl";
import type { InstancedMesh } from "three/webgpu";

import { Copies } from "../../drawing/copies";
import { createButterflyShape } from "../../effects/butterfly-shape";
import { chanceOf, createPaperPaint } from "../paper-look";

export type ShownButterfly = Butterfly & { readonly seconds: number };

/** Of four people, with what comes out of their wounds. */
const MOST = 90;
const SIZE = 2.1;
const FLAPS = 26; // radians for each second
const FLAP_METERS = 1.5;

const FLIES_AT = 1.5;
const BOB = { meters: 0.22, pace: 7 } as const;

/** Over the skin of who has it, in meters over the ground. */
const LANDS_BETWEEN = [0.6, 1.9] as const;

/** Before it blows up, it swells this fast. */
const WARNS_SECONDS = 0.6;
const BEATS = 24;

/** The butterflies of paper that go after somebody, and stay on them until they blow up. */
export function createPaperButterflies(): {
  readonly object: InstancedMesh;
  readonly show: (butterflies: readonly ShownButterfly[], seconds: number) => void;
} {
  const age = uniform(0);
  const phase = hash(instanceIndex).mul(40);
  const beat = sin(age.mul(FLAPS).add(phase)).mul(FLAP_METERS).add(0.5);
  const copies = new Copies(
    createButterflyShape(),
    createPaperPaint({
      positionNode: positionLocal.add(vec3(0, positionGeometry.x.abs().mul(beat), 0)),
    }),
    MOST,
  );

  return {
    object: copies.object,
    show(butterflies, seconds) {
      age.value += seconds;
      copies.show(butterflies, (each, { id, x, z, heading, fuse, seconds: lived }) => {
        const chance = chanceOf(id);
        const [low, high] = LANDS_BETWEEN;
        const left = fuse === null ? Infinity : fuse * STEP_SECONDS;
        const bob = Math.sin(lived * BOB.pace + chance * 9) * BOB.meters;
        const height = fuse === null ? FLIES_AT + bob : low + (high - low) * chance;
        const swell = left < WARNS_SECONDS ? 1.25 + Math.sin(left * BEATS) * 0.25 : 1;

        each.position.set(x, floorHeightAt({ x, z }) + height, z);
        each.rotation.set(fuse === null ? 0 : -0.9, heading, 0);
        each.scale.setScalar(SIZE * swell * Math.min(lived / 0.15 + 0.2, 1));
      });
    },
  };
}
