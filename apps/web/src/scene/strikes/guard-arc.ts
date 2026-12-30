import { type Action, BLOCK, floorHeightAt, PARRY, smoothstep as stepOf } from "@nelcota/game";
import { Mesh, PlaneGeometry, Quaternion, Vector3 } from "three";
import { mix, positionGeometry, uniform, vec2, vec3 } from "three/tsl";

import { DRAW_ORDER } from "../drawing/draw-order";
import { createGlowPaint, past } from "../drawing/paint/brush";
import { paint } from "../drawing/paint/paint";
import { FACING_CAMERA } from "../view/camera";
import type { StrikeEffect } from "./strike-effect";

const RADIUS = 1.35;
const MIDDLE_HEIGHT = 1.05;
const SCREEN_AXIS = new Vector3(0, 0, 1);

/** Until when a guard of now may stop a blow, or holds the one that came. Null without a guard. */
function guardOf(action: Action): { perfectSeconds: number; windowSeconds: number } | null {
  if (action.kind === "parry") {
    return PARRY;
  }

  if (action.kind !== "block") {
    return null;
  }

  return action.foe === null ? BLOCK : { ...BLOCK, windowSeconds: BLOCK.pushesAt };
}

/** A crescent on the side of the guard. While it is white, the answer is perfect. */
export function createGuardArc(): StrikeEffect {
  const open = uniform(0);
  const thick = uniform(0);
  const shine = uniform(0);

  // What is inside a circle and outside another one, a little behind it.
  const spot = positionGeometry.xy;
  const outer = spot.length().negate().add(0.96);
  const inner = spot.add(vec2(0.34, 0)).length().sub(thick.mul(-0.3).add(1.3));
  const edge = outer.min(inner);
  const drawn = past(open.mul(2).sub(1).sub(spot.y), 0);
  const core = past(edge, 0.028);
  const gold = mix(paint("#f5a623"), paint("#ffd34d"), core);

  const object = new Mesh(
    new PlaneGeometry(2, 2),
    createGlowPaint({
      depthTest: false,
      colorNode: mix(gold, vec3(1, 0.98, 0.9), core.mul(shine)),
      opacityNode: past(edge, 0).mul(drawn).mul(0.92),
    }),
  );
  const turn = new Quaternion();

  object.renderOrder = DRAW_ORDER.front;
  object.frustumCulled = false;
  object.scale.setScalar(RADIUS);

  return {
    object,
    show(pose) {
      const { action, actionSeconds: now, heading } = pose;
      const guard = guardOf(action);

      object.visible = guard !== null && now < guard.windowSeconds;

      if (guard === null || !object.visible) {
        return;
      }

      const { perfectSeconds, windowSeconds } = guard;

      open.value = stepOf(now, -0.03, 0.07) * 1.02;
      shine.value = 1 - stepOf(now, perfectSeconds - 0.02, perfectSeconds + 0.04);
      thick.value = 1 - stepOf(now, perfectSeconds, windowSeconds) * 0.85;
      object.position.set(pose.x, floorHeightAt(pose) + MIDDLE_HEIGHT, pose.z);

      // It looks at the camera, and its belly points to where the body looks on the screen.
      turn.setFromAxisAngle(SCREEN_AXIS, Math.atan2(-Math.cos(heading), Math.sin(heading)));
      object.quaternion.copy(FACING_CAMERA).multiply(turn);
    },
  };
}
