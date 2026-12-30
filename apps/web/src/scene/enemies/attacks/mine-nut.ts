import { floorHeightAt, MINE } from "@nelcota/game";
import { Group, Matrix4, Mesh, SphereGeometry } from "three";
import { uniform, vec3 } from "three/tsl";

import { createInstances } from "../../drawing/instances";
import { createGlowPaint } from "../../drawing/paint/brush";
import { createOutlines } from "../../drawing/paint/outline";
import { paint } from "../../drawing/paint/paint";
import { createToonPaint } from "../../drawing/paint/toon";
import { createNut } from "../../trees/cashew-fruit";
import type { ShownMine } from "./coming-blows";

const NUT_SCALE = 5.2;
const SHELL = "#5a3345";
const LIGHT_HEIGHT = 0.5;
const LIGHT_RADIUS = 0.11;

/** How fast its light blinks, in radians per second: waiting, and lit. */
const CALM_BLINK = 5;
const HURRIED_BLINK = 38;

/** It pops out of the ground, and swells before it blows up. */
const POP_SECONDS = 0.25;
const SWOLLEN = 0.45;

const HERE = [new Matrix4()];

export interface MineNut {
  object: Group;
  show: (mine: ShownMine) => void;
}

/** A dark nut with a red light on it, so nobody takes it for a common one. */
export function createMineMaker(): () => MineNut {
  const geometry = createNut().center().scale(NUT_SCALE, NUT_SCALE, NUT_SCALE);
  const material = createToonPaint({ color: SHELL });
  const bulb = new SphereGeometry(LIGHT_RADIUS, 10, 8);

  return () => {
    const object = new Group();
    const shine = uniform(0);
    const light = new Mesh(
      bulb,
      createGlowPaint({
        colorNode: paint("#ff2f1f")
          .mul(shine.add(0.35))
          .add(vec3(shine.mul(0.3))),
      }),
    );

    light.position.y = LIGHT_HEIGHT;
    object.add(
      createOutlines(geometry, HERE),
      createInstances({ geometry, material }, HERE),
      light,
    );

    return {
      object,
      show({ x, z, seconds, fuseSeconds }) {
        const lit = (fuseSeconds ?? 0) / MINE.fuseSeconds;
        const blink = fuseSeconds === null ? CALM_BLINK : HURRIED_BLINK;

        shine.value = 0.5 + 0.5 * Math.sin(seconds * blink);
        object.position.set(x, floorHeightAt({ x, z }) + 0.16, z);
        object.rotation.y = x * 3 + z; // no two of them lie in the same way
        object.scale.setScalar(Math.min(seconds / POP_SECONDS, 1) * (1 + lit * SWOLLEN));
      },
    };
  };
}
