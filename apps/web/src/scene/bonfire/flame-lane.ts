import {
  FLAME_LANE,
  floorHeightAt,
  type GroundPoint,
  laneWay,
  lerp,
  metersBetween,
  smoothstep as stepOf,
} from "@nelcota/game";
import { Group, Mesh, PlaneGeometry } from "three";
import { float, instanceIndex, mix, smoothstep, step, uniform, vec2 } from "three/tsl";

import type { Pose } from "../characters/pose";
import { DRAW_ORDER } from "../drawing/draw-order";
import { brushNoise, createGlowPaint, past } from "../drawing/paint/brush";
import { paint } from "../drawing/paint/paint";
import { createBurnPaint } from "../eclipse/abyss/abyss-paint";
import { Marks } from "../enemies/marks";
import { createGroundStrip } from "../skills/reach/ground-cloth";
import type { StrikeEffect } from "../strikes/strike-effect";
import { FACING_CAMERA } from "../view/camera";
import { BONFIRE, BONFIRE_TONES, LAVA } from "./bonfire-paint";

const COLUMNS = 40;
const ROWS = 4;

/** Two rows of flames, one on each side of the way. */
const FLAMES = 22;
const FLAME_METERS = 0.95;
const FLAME_LIFE = 0.5;

/** The blow is over at once, and the fire takes this long to run to the end. */
const RUN_SECONDS = 0.16;
const LASTS_SECONDS = RUN_SECONDS + 0.85;

interface Lane {
  from: GroundPoint;
  to: GroundPoint;
  /** Seconds since the fire left the staff. */
  elapsed: number;
}

/** How big a flame is, from 0 to 1, after the front of the fire passed there. */
function flareAt(seconds: number): number {
  return stepOf(seconds, 0, 0.09) * (1 - stepOf(seconds, 0.14, FLAME_LIFE));
}

/** The burnt ground, with the fire that runs over it. */
function createScorch() {
  const cloth = createGroundStrip(COLUMNS, ROWS);
  const front = uniform(0);
  const left = uniform(1);
  const age = uniform(0);
  const { place, positionNode, length } = cloth;
  const { halfWidth } = FLAME_LANE;
  const aside = place.y.abs().div(halfWidth);
  const torn = brushNoise(vec2(place.x.mul(1.1).sub(age.mul(3)), place.y.mul(2.2)));
  // Narrow at her feet, and round at the end.
  const wide = smoothstep(-0.3, 1.4, place.x).mul(smoothstep(0, 0.9, length.sub(place.x)));
  const body = wide.sub(aside).add(torn.sub(0.5).mul(0.35));
  const passed = step(place.x, front);
  const hot = smoothstep(2.6, 0, front.sub(place.x)).mul(left);
  const fire = body.mul(1.4).mul(left).add(hot).sub(1);
  const veins = past(float(0.05).sub(brushNoise(place.mul(2.4)).sub(0.5).abs()), 0).mul(left);
  const color = mix(
    mix(paint(LAVA.black), paint(BONFIRE.orange), veins),
    mix(paint(BONFIRE.gold), paint(BONFIRE.white), past(fire, 0.3)),
    past(fire, 0),
  );
  const object = new Mesh(
    cloth.shape,
    createGlowPaint({
      positionNode,
      colorNode: color,
      opacityNode: past(body, 0)
        .mul(mix(left.mul(0.6), 1, past(fire, 0)))
        .mul(passed),
    }),
  );

  object.renderOrder = DRAW_ORDER.mark;
  object.frustumCulled = false; // its shape changes with each one

  return { object, cloth, front, left, age };
}

/** A tongue of fire that runs along the ground, away from the staff. */
export function createFlameLane(): StrikeEffect {
  const scorch = createScorch();
  const flames = new Marks(
    new PlaneGeometry(2, 2),
    createBurnPaint({ age: scorch.age, seed: float(instanceIndex).mul(1.7) }, BONFIRE_TONES),
    FLAMES,
  );
  const object = new Group().add(scorch.object, flames.object);
  let lane: Lane | null = null;

  flames.object.renderOrder = DRAW_ORDER.effect;

  /** The fire stays where it was thrown, even when another move starts. */
  function follow(pose: Pose, seconds: number): void {
    const { action, actionSeconds } = pose;
    const since = actionSeconds - FLAME_LANE.landsAt;

    if (action.kind === "flameLane" && since >= 0) {
      const isNew = lane === null || lane.elapsed > since;

      lane =
        isNew || lane === null
          ? { ...laneWay(pose, pose.heading), elapsed: since }
          : { ...lane, elapsed: since };

      return;
    }

    if (lane !== null) {
      const elapsed = lane.elapsed + seconds;

      lane = elapsed >= LASTS_SECONDS ? null : { ...lane, elapsed };
    }
  }

  function light({ from, to, elapsed }: Lane): void {
    flames.start();

    for (let flame = 0; flame < FLAMES; flame += 1) {
      const share = (flame + 1) / FLAMES;
      const side = (flame % 2 === 0 ? 0.5 : -0.5) * FLAME_LANE.halfWidth;
      const meters = Math.max(metersBetween(from, to), 0.001);
      const x = lerp(from.x, to.x, share) + ((to.z - from.z) / meters) * side;
      const z = lerp(from.z, to.z, share) - ((to.x - from.x) / meters) * side;
      const flare = flareAt(elapsed - share * RUN_SECONDS);
      const size = FLAME_METERS * flare * (0.8 + 0.4 * Math.abs(Math.sin(flame * 2.4)));

      flames.put([x, floorHeightAt({ x, z }) + size * 0.55, z], size, FACING_CAMERA);
    }

    flames.end();
  }

  return {
    object,
    show(pose, seconds) {
      follow(pose, seconds);
      object.visible = lane !== null;

      if (lane === null) {
        return;
      }

      const { from, to, elapsed } = lane;

      scorch.cloth.lay(from, to, FLAME_LANE.halfWidth);
      scorch.age.value = elapsed;
      scorch.front.value = (metersBetween(from, to) + 0.1) * Math.min(elapsed / RUN_SECONDS, 1);
      scorch.left.value = 1 - stepOf(elapsed, RUN_SECONDS, LASTS_SECONDS);
      light(lane);
    },
  };
}
