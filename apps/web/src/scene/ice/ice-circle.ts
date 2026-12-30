import {
  floorHeightAt,
  ICE_VOLLEY,
  pointAhead,
  smoothstep as stepOf,
  SUN_SHOT,
} from "@nelcota/game";
import { Mesh, PlaneGeometry } from "three";
import {
  atan,
  float,
  fract,
  mix,
  positionGeometry,
  smoothstep,
  step,
  uniform,
  vec3,
} from "three/tsl";

import type { Pose } from "../characters/pose";
import { DRAW_ORDER } from "../drawing/draw-order";
import { createGlowPaint, past, ring } from "../drawing/paint/brush";
import { paint } from "../drawing/paint/paint";
import type { StrikeEffect } from "../strikes/strike-effect";
import { ICE } from "./ice-paint";
import { drawSnowflake } from "./snowflake";

const METERS_AHEAD = 0.95;
const HEIGHT = 1.4;

/** It leans back, or a camera that looks from above would see only its edge. */
const LEAN = -0.8;

const CLOSE_SECONDS = 0.2;

interface CircleLook {
  size: number;
  opensIn: number;
  closesAt: number;
}

/** The circle that this move opens in front of the bow, or null. */
function circleOf({ hero, action }: Pose): CircleLook | null {
  if (hero !== "iceArcher") {
    return null;
  }

  switch (action.kind) {
    case "iceVolley":
      return {
        size: 0.85,
        opensIn: ICE_VOLLEY.startsAt,
        closesAt: ICE_VOLLEY.startsAt + ICE_VOLLEY.arrows * ICE_VOLLEY.secondsPerArrow,
      };
    case "sunShot":
      return {
        size: 1.35,
        opensIn: SUN_SHOT.releasesAt * 0.8,
        closesAt: SUN_SHOT.releasesAt + 0.1,
      };
    default:
      return null;
  }
}

/** A circle of light with a snowflake, in front of the bow. The arrows of the big skills cross it. */
export function createIceCircle(): StrikeEffect {
  const age = uniform(0);
  const opened = uniform(0);
  const spot = positionGeometry.xy;
  const far = spot.length();
  const angle = atan(spot.x, spot.y);
  const ticks = step(0.4, fract(angle.sub(age.mul(2.5)).mul(18 / (Math.PI * 2))));
  const flake = drawSnowflake(spot.div(0.78), 0.028, age.mul(1.8));
  const lines = ring(far, float(0.95), float(0.03))
    .max(ring(far, float(0.83), float(0.022)).mul(ticks))
    .max(past(flake, 0));
  const halo = past(flake, -0.05).mul(0.55);
  const glass = smoothstep(0.72, 1, far).mul(step(far, 0.95));
  const object = new Mesh(
    new PlaneGeometry(2, 2),
    createGlowPaint({
      colorNode: mix(paint(ICE.blue), vec3(1), lines),
      opacityNode: lines.max(halo).max(glass).mul(opened),
    }),
  );

  object.renderOrder = DRAW_ORDER.effect;

  return {
    object,
    show(pose) {
      const look = circleOf(pose);
      const { heading, actionSeconds } = pose;

      object.visible = look !== null && actionSeconds < look.closesAt + CLOSE_SECONDS;

      if (look === null) {
        return;
      }

      const { size, opensIn, closesAt } = look;
      const closed = stepOf(actionSeconds, closesAt, closesAt + CLOSE_SECONDS);
      const { x, z } = pointAhead(pose, heading, METERS_AHEAD);

      age.value = actionSeconds;
      opened.value = stepOf(actionSeconds, 0, opensIn) * (1 - closed);
      object.scale.setScalar(size * (0.4 + 0.6 * stepOf(actionSeconds, 0, opensIn) + closed * 0.4));
      object.position.set(x, floorHeightAt(pose) + HEIGHT, z);
      object.rotation.set(LEAN, heading, 0, "YXZ");
    },
  };
}
