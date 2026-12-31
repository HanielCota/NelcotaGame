import {
  type Action,
  EMBER_CLOAK,
  FLAME_LANE,
  HEARTH_CALL,
  METEOR_CALL,
  smoothstep as stepOf,
  SPARK,
} from "@nelcota/game";
import { Group, Mesh, type Object3D, PlaneGeometry, Vector3 } from "three";
import { atan, mix, positionGeometry, smoothstep, uniform } from "three/tsl";

import type { Pose } from "../characters/pose";
import { DRAW_ORDER } from "../drawing/draw-order";
import { brushNoise, createGlowPaint, past, ring } from "../drawing/paint/brush";
import { paint } from "../drawing/paint/paint";
import { aroundMiddle } from "../eclipse/eclipse-paint";
import type { StrikeEffect } from "../strikes/strike-effect";
import { FACING_CAMERA, TO_CAMERA } from "../view/camera";
import { BONFIRE } from "./bonfire-paint";
import { createHealingCrosses } from "./healing-crosses";

const REACH_METERS = 0.8;
const CHARGE_SIZE = 0.4;

/** Before the leaves of gold, or the staff would hide its own light. */
const AHEAD_METERS = 0.3;
const BURST_SECONDS = 0.35;

/** Where the crosses float around the fire, to the side and up, in meters. */
const CROSSES = [
  [-0.32, 0.18],
  [0.02, 0.4],
  [-0.32, -0.16],
  [0.3, 0.26],
] as const;
const CROSS_SIZE = 0.085;

/** When the fire leaves the staff in each move, in seconds. */
const LEAVES_AT: Partial<Readonly<Record<Action["kind"], number>>> = {
  spark: SPARK.releasesAt,
  hearthCall: HEARTH_CALL.callsAt,
  flameLane: FLAME_LANE.landsAt,
  emberCloak: EMBER_CLOAK.opensAt,
  meteorCall: METEOR_CALL.callsAt,
};

interface Glow {
  /** How much bigger the flame is, from 0 to 1. */
  readonly charge: number;
  /** The age of the ring that leaves it, from 0 to 1. */
  readonly burst: number;
}

/** The flame grows until something leaves it, and then lets go a ring of light. */
export function glowOf({ action, actionSeconds }: Pick<Pose, "action" | "actionSeconds">): Glow {
  const leavesAt = LEAVES_AT[action.kind];

  if (leavesAt === undefined) {
    return { charge: 0, burst: 1 };
  }

  const since = actionSeconds - leavesAt;

  return since < 0
    ? { charge: stepOf(actionSeconds, 0, leavesAt), burst: 1 }
    : { charge: 1 - stepOf(since, 0, BURST_SECONDS), burst: Math.min(since / BURST_SECONDS, 1) };
}

/** The warm light around the fire of the staff, and the green crosses that float beside it. */
export function createStaffLight(flame: Object3D): StrikeEffect {
  const age = uniform(0);
  const charge = uniform(0);
  const burst = uniform(1);
  const spot = positionGeometry.xy;
  const far = spot.length();
  const angle = atan(spot.x, spot.y);
  const flicker = brushNoise(aroundMiddle(spot, 1.6).add(age.mul(1.7)));
  const rays = angle.mul(5).add(age.mul(0.5)).cos().abs().pow(8).mul(0.12).mul(charge.add(0.25));
  const edge = flicker.mul(0.16).add(0.38).add(charge.mul(0.12)).add(rays);
  const halo = smoothstep(edge, 0, far);
  const heart = past(charge.mul(0.17).sub(far), 0);
  const wave = ring(far, burst.sqrt().mul(0.9), burst.oneMinus().mul(0.03));
  const light = new Mesh(
    new PlaneGeometry(2, 2),
    createGlowPaint({
      colorNode: mix(
        mix(paint(BONFIRE.gold), paint(BONFIRE.cream), halo),
        paint(BONFIRE.white),
        heart.max(wave),
      ),
      opacityNode: halo.mul(charge.mul(0.3).add(0.45)).max(heart.mul(0.85)).max(wave),
    }),
  );

  const crosses = createHealingCrosses(CROSSES.length);
  const object = new Group().add(light, crosses.object);
  const place = new Vector3();
  let seconds = 0;

  light.quaternion.copy(FACING_CAMERA);
  light.renderOrder = DRAW_ORDER.effect;
  light.frustumCulled = false;

  /** Each one goes up and down at its own time. */
  function floatCrosses(charged: number): void {
    crosses.start();

    for (const [index, [x, y]] of CROSSES.entries()) {
      const wave = Math.sin(seconds * 2 + index * 1.9);

      place
        .set(x, y + wave * 0.05, 0)
        .applyQuaternion(FACING_CAMERA)
        .add(light.position);
      crosses.put(place.toArray(), CROSS_SIZE * (1 + wave * 0.15 + charged), FACING_CAMERA);
    }

    crosses.end();
  }

  return {
    object,
    show(pose, elapsed) {
      const glow = glowOf(pose);

      seconds += elapsed;
      age.value = seconds;
      charge.value = glow.charge;
      burst.value = glow.burst;
      light.scale.setScalar(REACH_METERS * (1 + glow.charge * CHARGE_SIZE));
      flame.getWorldPosition(light.position).addScaledVector(TO_CAMERA, AHEAD_METERS);
      floatCrosses(glow.charge);
      object.visible = pose.action.kind !== "fallen";
    },
  };
}
