import { EXTERMINATION, floorHeightAt, smoothstep as stepOf } from "@nelcota/game";
import { Group, Mesh, SphereGeometry, Vector3 } from "three";
import {
  mix,
  mx_noise_float,
  normalView,
  positionGeometry,
  positionViewDirection,
  smoothstep,
  uniform,
  vec3,
} from "three/tsl";
import type { UniformNode } from "three/webgpu";

import { DRAW_ORDER } from "../../drawing/draw-order";
import { createGlowPaint, past } from "../../drawing/paint/brush";
import { paint } from "../../drawing/paint/paint";
import { BLOSSOM, IMPERIAL } from "../imperial-paint";
import { createLeafSwirl } from "./leaf-swirl";

const LEAVES = 280;
const MIDDLE_HEIGHT = 1.4;
const OPENS_WIDER = 1.7;
const { closesFor, cuts, secondsPerCut, reach } = EXTERMINATION;
const WHOLE_SECONDS = closesFor + cuts * secondsPerCut;
const FADES_SECONDS = 0.18;

/** The leaves that closed around somebody, with the seconds since then. */
export interface ShownSphere {
  readonly id: string;
  readonly owner: string;
  readonly x: number;
  readonly z: number;
  readonly seconds: number;
}

/** What a ball of light shows now. */
interface BallLight {
  readonly age: UniformNode<"float", number>;
  readonly shine: UniformNode<"float", number>;
}

/** A ball of light, clear in the middle, with cuts that run over it. */
export function createLightBall(
  { age, shine }: BallLight,
  [dark, bright]: readonly [string, string],
): Mesh {
  const edge = normalView.dot(positionViewDirection).abs().oneMinus();
  const flow = mx_noise_float(positionGeometry.mul(2.2).add(vec3(age.mul(1.4), age.mul(-0.8), 0)));
  const cut = past(flow.abs().negate().add(0.03), 0);
  const rim = smoothstep(0.55, 1, edge);
  const object = new Mesh(
    new SphereGeometry(1, 36, 22),
    createGlowPaint({
      colorNode: mix(
        mix(paint(dark), paint(bright), rim),
        paint(IMPERIAL.white),
        cut.max(past(edge, 0.9)).max(shine.mul(0.6)),
      ),
      opacityNode: rim.mul(0.6).add(cut.mul(0.6)).add(0.1).add(shine.mul(0.3)).clamp(0, 0.95),
    }),
  );

  object.renderOrder = DRAW_ORDER.effect;
  object.frustumCulled = false;

  return object;
}

/** The leaves close as a ball around who is there, and cut until it breaks. */
export function createExterminationSphere(): {
  object: Group;
  show: (sphere: ShownSphere) => void;
} {
  const age = uniform(0);
  const shine = uniform(0);
  const ball = createLightBall({ age, shine }, [BLOSSOM.rose, BLOSSOM.pink]);
  const swirl = createLeafSwirl(LEAVES);
  const object = new Group().add(ball, swirl.object);
  const middle = new Vector3();
  let before = 0;

  return {
    object,
    show({ x, z, seconds }) {
      const passed = Math.max(seconds - before, 0);
      const closed = stepOf(seconds, 0, closesFor);
      const left = 1 - stepOf(seconds, WHOLE_SECONDS - FADES_SECONDS, WHOLE_SECONDS);
      const beat = ((seconds - closesFor) / secondsPerCut) % 1;
      const wide = OPENS_WIDER + (1 - OPENS_WIDER) * closed;

      before = seconds;
      age.value = seconds;
      shine.value = seconds > closesFor ? (1 - beat) ** 2 : 0;
      middle.set(x, floorHeightAt({ x, z }) + MIDDLE_HEIGHT, z);
      ball.position.copy(middle);
      ball.scale.setScalar(Math.max(reach * wide * closed * left, 0.001));
      swirl.follow(
        { middle, radius: reach * wide, height: 1, pace: 11, share: left, roundness: 1 },
        passed,
      );
    },
  };
}
