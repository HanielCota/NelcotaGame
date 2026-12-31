import { floorHeightAt, type GroundPoint, metersBetween } from "@nelcota/game";
import { Mesh, PlaneGeometry } from "three";
import { mix, smoothstep, uniform, uv, vec2 } from "three/tsl";

import type { Pose } from "../../characters/pose";
import { DRAW_ORDER } from "../../drawing/draw-order";
import { brushNoise, createGlowPaint, past } from "../../drawing/paint/brush";
import { paint } from "../../drawing/paint/paint";
import type { StrikeEffect } from "../../strikes/strike-effect";
import { IMPERIAL } from "../imperial-paint";

const FADES_SECONDS = 0.32;
const WIDTH = 1.5;
const HEIGHT = 1.2;

/** Where a step faster than the eye began, or null for every other action. */
function leftFrom({ action }: Pose): GroundPoint | null {
  return action.kind === "flashStep" || action.kind === "spiritDance" || action.kind === "execution"
    ? action.from
    : null;
}

/** Only this line of light tells from where he came. */
export function createFlashTrail(): StrikeEffect {
  const left = uniform(0);
  const long = uniform(1);
  const place = uv(); // y goes from 0, where he is, to 1, where he was
  const aside = place.x.sub(0.5).abs().mul(2);
  const hair = brushNoise(vec2(place.x.mul(12), place.y.mul(long).mul(0.35))).sub(0.5);
  const inside = left
    .mul(place.y.mul(0.8).oneMinus())
    .mul(smoothstep(0, 0.08, place.y))
    .mul(0.6)
    .sub(aside.mul(0.7))
    .add(hair.mul(0.9).mul(left));
  const object = new Mesh(
    new PlaneGeometry(1, 1).rotateX(-Math.PI / 2).translate(0, 0, -0.5),
    createGlowPaint({
      colorNode: mix(paint(IMPERIAL.gold), paint(IMPERIAL.white), past(inside, 0.22)),
      opacityNode: past(inside, 0).mul(left).mul(0.9),
    }),
  );
  let from: GroundPoint | null = null;

  object.renderOrder = DRAW_ORDER.effect;
  object.frustumCulled = false;

  return {
    object,
    show(pose, seconds) {
      const start = leftFrom(pose);

      left.value = Math.max(left.value - seconds / FADES_SECONDS, 0);

      if (start !== null && start !== from) {
        left.value = 1;
      }

      if (start !== null) {
        const meters = Math.max(metersBetween(start, pose), 0.01);

        long.value = meters;
        object.position.set(pose.x, floorHeightAt(pose) + HEIGHT, pose.z);
        object.rotation.y = Math.atan2(pose.x - start.x, pose.z - start.z);
        object.scale.set(WIDTH, 1, meters);
      }

      from = start;
      object.visible = left.value > 0;
    },
  };
}
