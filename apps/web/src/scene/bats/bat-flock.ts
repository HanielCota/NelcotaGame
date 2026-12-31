import { BAT_FLOCK, floorHeightAt, type GroundPoint, smoothstep as stepOf } from "@nelcota/game";
import { Group, Mesh, type Object3D, PlaneGeometry } from "three";
import { atan, float, fract, mix, positionGeometry, smoothstep, step, uniform } from "three/tsl";
import type { MeshBasicNodeMaterial, UniformNode } from "three/webgpu";

import { DRAW_ORDER } from "../drawing/draw-order";
import { createGlowPaint, past, ring } from "../drawing/paint/brush";
import { paint } from "../drawing/paint/paint";
import { createBatMaker } from "./bat";
import { BLOOD } from "./blood-paint";

/** The bats that bite around somebody, at the moment of the picture. */
export interface ShownFlock extends GroundPoint {
  owner: string;
  seconds: number;
}

interface FlockView {
  object: Object3D;
  show: (flock: ShownFlock) => void;
}

const TURNS_PER_SECOND = 0.75;
const SCALE = 1.5;
const COMES_IN = 0.35;
const LEAVES_IN = 0.4;

/** The circle on the ground is a little over it, or the grass and the floor would cut it. */
const LINE_HEIGHT = 0.08;

/** The border of where they bite, with a dash that turns. */
function createRing(age: UniformNode<"float", number>, shown: UniformNode<"float", number>): Mesh {
  const spot = positionGeometry.xy;
  const far = spot.length();
  const angle = atan(spot.x, spot.y).div(Math.PI * 2);
  const dash = step(0.35, fract(angle.mul(14).add(age.mul(0.8))));
  const line = ring(far, float(0.97), float(0.016)).mul(mix(0.35, 1, dash));
  const haze = smoothstep(0.62, 1, far).mul(step(far, 0.97)).mul(0.2);
  const object = new Mesh<PlaneGeometry, MeshBasicNodeMaterial>(
    new PlaneGeometry(2, 2),
    createGlowPaint({
      colorNode: mix(paint(BLOOD.dark), paint(BLOOD.bright), past(line, 0.5)),
      opacityNode: line.mul(0.8).max(haze).mul(shown),
    }),
  );

  object.rotation.x = -Math.PI / 2;
  object.position.y = LINE_HEIGHT;
  object.scale.setScalar(BAT_FLOCK.reach);
  object.renderOrder = DRAW_ORDER.mark;

  return object;
}

/** Two big bats that go around and around, near and far, over a circle on the ground. */
export function createBatFlockMaker(): () => FlockView {
  const createBat = createBatMaker();

  return () => {
    const age = uniform(0);
    const shown = uniform(0);
    const bats = Array.from({ length: BAT_FLOCK.bats }, createBat);
    const object = new Group().add(createRing(age, shown), ...bats.map((bat) => bat.object));

    return {
      object,
      show({ x, z, seconds }) {
        const { seconds: lasts, reach } = BAT_FLOCK;
        const here = stepOf(seconds, 0, COMES_IN) * (1 - stepOf(seconds, lasts - LEAVES_IN, lasts));

        age.value = seconds;
        shown.value = here;
        object.position.set(x, floorHeightAt({ x, z }), z);

        for (const [index, bat] of bats.entries()) {
          const angle = (seconds * TURNS_PER_SECOND + index / bats.length) * Math.PI * 2;
          const wide = here * reach * (0.62 + 0.24 * Math.sin(seconds * 3.1 + index * 2));
          const height = 1.35 + 0.35 * Math.sin(seconds * 4.3 + index * 2.6);

          bat.object.position.set(Math.sin(angle) * wide, height, Math.cos(angle) * wide);
          bat.object.rotation.set(0.15, angle + Math.PI / 2, 0.35, "YXZ"); // it leans into the turn
          bat.object.scale.setScalar(SCALE * Math.max(here, 0.01));
          bat.flap(seconds + index * 0.37);
        }
      },
    };
  };
}
