import { Color, Group, MathUtils, Mesh, PlaneGeometry, SphereGeometry } from "three";
import { positionGeometry, smoothstep, uniform } from "three/tsl";
import { MeshBasicNodeMaterial } from "three/webgpu";

import { DRAW_ORDER } from "../../drawing/draw-order";
import { createGlowPaint } from "../../drawing/paint/brush";
import { FACING_CAMERA } from "../../view/camera";
import { SMALLEST } from "../body/limbs";
import { SOCKET } from "../body/made/caju-bravo";
import type { Gear } from "./gear";

/** In the dark, everybody waits a moment for them. */
const OPEN = { startsAt: 1.4, endsAt: 2.5 } as const;
const BLINK_EVERY = 4.7;
const BLINK_SECONDS = 0.16;
const HALO = 0.34;
const LIGHT = new Color("#ffcf4a");

/** Two lights in the holes of his face, the only ones that the dark does not take. */
export function createGiantEyes(): Gear {
  const object = new Group();
  const open = uniform(1);
  const eye = new MeshBasicNodeMaterial({ color: LIGHT });
  const pupil = new MeshBasicNodeMaterial({ color: "#3a0f08" });
  const reach = positionGeometry.xy.length().div(HALO);
  const halo = createGlowPaint({
    color: LIGHT,
    opacityNode: smoothstep(1, 0, reach).pow(2).mul(0.5).mul(open),
  });
  const eyes = [1, -1].map((side) => {
    const one = new Group();
    const ball = new Mesh(new SphereGeometry(0.105, 18, 12).scale(1.15, 0.8, 0.5), eye);
    const slit = new Mesh(new SphereGeometry(0.05, 10, 8).scale(0.42, 1.35, 0.5), pupil);
    const light = new Mesh(new PlaneGeometry(HALO * 2, HALO * 2), halo);

    slit.position.z = 0.042;
    light.position.z = 0.06;
    light.renderOrder = DRAW_ORDER.effect;
    one.add(ball, slit, light);
    one.position.set(SOCKET[0] * side, SOCKET[1], SOCKET[2]);
    one.quaternion.copy(FACING_CAMERA);
    object.add(one);

    return one;
  });
  let rising = 0;

  return {
    object,
    show(doing, _, time, seconds) {
      rising = doing === "rising" ? rising + seconds : 0;

      const isBlinking = doing !== "rising" && time % BLINK_EVERY < BLINK_SECONDS;
      const awake = MathUtils.smoothstep(rising, OPEN.startsAt, OPEN.endsAt);
      const share = doing === "rising" ? awake : Number(!isBlinking && doing !== "dying");

      open.value = share;

      for (const one of eyes) {
        one.scale.y = Math.max(share, SMALLEST);
      }
    },
  };
}
