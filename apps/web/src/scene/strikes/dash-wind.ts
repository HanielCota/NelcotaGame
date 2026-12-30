import {
  DASH,
  dashTravel,
  floorHeightAt,
  type GroundPoint,
  metersBetween,
  smoothstep as stepOf,
} from "@nelcota/game";
import { BufferAttribute, BufferGeometry, MathUtils, Mesh, Vector3 } from "three";
import { attribute, cos, cross, mix, sin, smoothstep, uniform, vec3 } from "three/tsl";
import type { Node } from "three/webgpu";

import type { Pose } from "../characters/pose";
import { DRAW_ORDER } from "../drawing/draw-order";
import { createGlowPaint } from "../drawing/paint/brush";
import { paint } from "../drawing/paint/paint";
import { TO_CAMERA } from "../view/camera";
import type { StrikeEffect } from "./strike-effect";

const STRANDS = 8;
const PIECES = 40;
const UP = new Vector3(0, 1, 0);

/** The old end of the strands follows the same way, this much later. */
const TAIL_SECONDS = 0.27;

/** The air goes on a little after the body stops. */
const OVERSHOOT = 1.5;
const WIND_SECONDS = DASH.stopsAt + TAIL_SECONDS + 0.14;

interface Gust {
  from: GroundPoint;
  heading: number;
  elapsed: number;
  reach: number;
}

/** A number that is always the same for the same strand. */
function pick(strand: number, key: number, lowest: number, highest: number): number {
  return MathUtils.lerp(lowest, highest, MathUtils.seededRandom(strand * 31 + key));
}

function createStrands(): BufferGeometry {
  const corners: number[] = [];
  const strands: number[] = [];
  const index: number[] = [];

  for (let strand = 0; strand < STRANDS; strand += 1) {
    const look = [
      ((strand + pick(strand, 1, 0, 0.7)) / STRANDS) * Math.PI * 2, // angle
      pick(strand, 2, 0.5, 1.1), // meters from the middle
      pick(strand, 3, 0, 1.6), // meters behind
      pick(strand, 4, 0.014, 0.032), // half of the width
    ];

    for (let piece = 0; piece <= PIECES; piece += 1) {
      const first = corners.length / 3;

      corners.push(piece / PIECES, -1, 0, piece / PIECES, 1, 0);
      strands.push(...look, ...look);

      if (piece < PIECES) {
        index.push(first, first + 1, first + 2, first + 1, first + 3, first + 2);
      }
    }
  }

  return new BufferGeometry()
    .setAttribute("position", new BufferAttribute(new Float32Array(corners), 3))
    .setAttribute("strand", new BufferAttribute(new Float32Array(strands), 4))
    .setIndex(index);
}

/** Threads of air that the body pulls along, turning around the way of the dash. */
export function createDashWind(): StrikeEffect {
  const head = uniform(0);
  const tail = uniform(0);
  const left = uniform(1);
  const toCamera = uniform(new Vector3());
  const corner = attribute<"vec3">("position", "vec3");
  const strand = attribute<"vec4">("strand", "vec4");

  function airAt(way: Node<"float">): Node<"vec3"> {
    const angle = strand.x.add(way.mul(0.16));
    const open = strand.y.mul(smoothstep(0, 4, way).mul(0.2).add(0.8));

    return vec3(sin(angle).mul(open), cos(angle).mul(open).mul(0.85).add(1.05).max(0.12), way);
  }

  const end = head.sub(strand.z).max(0);
  const way = mix(tail.min(end), end, corner.x);
  const spot = airAt(way);
  const aside = cross(airAt(way.add(0.05)).sub(spot), toCamera).normalize();

  // Sharp at both ends, and thicker close to the body.
  const taper = corner.x.max(0.0001).pow(1.6).mul(Math.PI).sin().mul(left);
  const inside = smoothstep(0.45, 0.6, corner.y.abs()).oneMinus();

  const object = new Mesh(
    createStrands(),
    createGlowPaint({
      positionNode: spot.add(aside.mul(corner.y).mul(strand.w).mul(taper)),
      colorNode: mix(paint("#8fd0f5"), vec3(1), inside),
      opacity: 0.92,
    }),
  );
  let gust: Gust | null = null;

  object.frustumCulled = false; // the paint decides where it is
  object.renderOrder = DRAW_ORDER.effect;

  /** The air outlives the dash, even when a roll cuts it. */
  function follow(pose: Pose, seconds: number): void {
    const { action, actionSeconds, heading } = pose;

    if (action.kind === "dash") {
      const reach = metersBetween(action.from, pose);

      gust = { from: action.from, heading, elapsed: actionSeconds, reach };

      return;
    }

    const elapsed = (gust?.elapsed ?? WIND_SECONDS) + seconds;

    gust = gust === null || elapsed >= WIND_SECONDS ? null : { ...gust, elapsed };
  }

  return {
    object,
    show(pose, seconds) {
      follow(pose, seconds);
      object.visible = gust !== null && gust.elapsed > DASH.leavesAt && gust.elapsed < WIND_SECONDS;

      if (gust === null || !object.visible) {
        return;
      }

      const { from, heading, elapsed, reach } = gust;

      head.value = reach + OVERSHOOT * stepOf(elapsed, DASH.stopsAt - 0.2, WIND_SECONDS);
      tail.value = Math.min(DASH.meters * dashTravel(elapsed - TAIL_SECONDS), reach);
      left.value = 1 - stepOf(elapsed, DASH.stopsAt, WIND_SECONDS);
      toCamera.value.copy(TO_CAMERA).applyAxisAngle(UP, -heading);
      object.position.set(from.x, floorHeightAt(from), from.z);
      object.rotation.y = heading;
    },
  };
}
