import { floorHeightAt, QUICK_SHOTS, smoothstep as stepOf, STEP_SECONDS } from "@nelcota/game";
import { InstancedMesh, PlaneGeometry } from "three";
import { cos, float, instanceIndex, mix, sin, uniform, uv, vec3 } from "three/tsl";

import { DRAW_ORDER } from "../drawing/draw-order";
import { createGlowPaint, past } from "../drawing/paint/brush";
import { paint } from "../drawing/paint/paint";
import type { StrikeEffect } from "./strike-effect";

const STRANDS = 3;
const PIECES = 36;

/** How far each strand goes around the body, in radians, and how fast it turns. */
const STRAND_TURN = 2.7;
const TURN_PER_SECOND = 8;

const RADIUS = 1.05;
const LOWEST = 0.3;
const CLIMB = 1.5;
const HALF_WIDTH = 0.2;

const GROW_SECONDS = 0.25;

/** The wind gets thin before the end, so the person knows that it is ending. */
const FADE_SECONDS = 1;

/** Threads of green wind that climb around the body while its shots are quick. */
export function createQuickWind(): StrikeEffect {
  const age = uniform(0);
  const strength = uniform(0);
  const place = uv(); // x goes along the strand
  const angle = place.x
    .mul(STRAND_TURN)
    .add(float(instanceIndex).mul((Math.PI * 2) / STRANDS))
    .add(age.mul(TURN_PER_SECOND));
  const taper = place.x.max(0.0001).mul(Math.PI).sin().mul(strength);
  const aside = place.y.sub(0.5).mul(2);
  const inside = float(0.55).sub(aside.abs());

  const object = new InstancedMesh(
    new PlaneGeometry(1, 1, PIECES, 1),
    createGlowPaint({
      positionNode: vec3(
        sin(angle).mul(RADIUS),
        place.x.mul(CLIMB).add(LOWEST).add(aside.mul(taper).mul(HALF_WIDTH)),
        cos(angle).mul(RADIUS),
      ),
      colorNode: mix(paint("#4fd08c"), paint("#f4ffe6"), past(inside, 0)),
      opacity: 0.92,
    }),
    STRANDS,
  );

  object.frustumCulled = false; // the paint decides where it is
  object.renderOrder = DRAW_ORDER.effect;

  return {
    object,
    show(pose, seconds) {
      const left = pose.quickSteps * STEP_SECONDS;

      object.visible = left > 0;

      if (!object.visible) {
        return;
      }

      age.value += seconds;
      strength.value =
        stepOf(QUICK_SHOTS.lasts - left, 0, GROW_SECONDS) * stepOf(left, 0, FADE_SECONDS);
      object.position.set(pose.x, floorHeightAt(pose), pose.z);
    },
  };
}
