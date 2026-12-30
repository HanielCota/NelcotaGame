import {
  COUNTER,
  floorHeightAt,
  type GroundPoint,
  pointAhead,
  smoothstep as stepOf,
} from "@nelcota/game";
import { BufferAttribute, BufferGeometry, Mesh, Vector3 } from "three";
import { attribute, mix, smoothstep, step, uniform, vec3 } from "three/tsl";

import type { Pose } from "../characters/pose";
import { DRAW_ORDER } from "../drawing/draw-order";
import { createGlowPaint } from "../drawing/paint/brush";
import { paint } from "../drawing/paint/paint";
import { TO_CAMERA } from "../view/camera";
import type { StrikeEffect } from "./strike-effect";

const PIECES = 32;
const LINE_SECONDS = COUNTER.cutsAt + 0.3;
const WAIST_HEIGHT = 1;

/** The cut goes on past the body, like the tail of a brush. */
const OVERSHOOT = 1.2;

/** Meters above the waist and half of the width of each line. The first one is the cut itself. */
const LINES = [
  [0, 0.26],
  [0.5, 0.05],
  [-0.4, 0.06],
  [0.85, 0.03],
] as const;

export interface Cut {
  from: GroundPoint;
  to: GroundPoint;
  heading: number;
  elapsed: number;
}

/** Each corner knows how far along the line it is, its side, and the height and width of the line. */
function createLines(): BufferGeometry {
  const corners = LINES.flatMap(([rise, width]) =>
    Array.from({ length: PIECES + 1 }).flatMap((_, piece) =>
      [-1, 1].flatMap((side) => [piece / PIECES, side, rise, width]),
    ),
  );
  const index = LINES.flatMap((_, line) =>
    Array.from({ length: PIECES }).flatMap((__, piece) => {
      const first = (line * (PIECES + 1) + piece) * 2;

      return [first, first + 1, first + 2, first + 1, first + 3, first + 2];
    }),
  );

  return new BufferGeometry()
    .setAttribute("position", new BufferAttribute(new Float32Array((corners.length / 4) * 3), 3))
    .setAttribute("line", new BufferAttribute(new Float32Array(corners), 4))
    .setIndex(index);
}

/** The stroke outlives the answer, even when a roll cuts it. */
export function cutAfter(
  cut: Cut | null,
  { action, actionSeconds, x, z, heading }: Pose,
  seconds: number,
): Cut | null {
  if (action.kind !== "counter") {
    const elapsed = (cut?.elapsed ?? LINE_SECONDS) + seconds;

    return cut === null || elapsed >= LINE_SECONDS ? null : { ...cut, elapsed };
  }

  // After the cut the body may turn, and the stroke stays where it was.
  return actionSeconds > COUNTER.cutsAt && cut !== null
    ? { ...cut, elapsed: actionSeconds }
    : { from: action.from, to: { x, z }, heading, elapsed: actionSeconds };
}

/** One golden stroke along the way that the body went through who gave the blow. */
export function createCounterLine(): StrikeEffect {
  const from = uniform(new Vector3());
  const to = uniform(new Vector3());
  const aside = uniform(new Vector3());
  const left = uniform(1);
  const line = attribute<"vec4">("line", "vec4");
  const share = line.x;

  // The tail lets go first, and both ends are sharp.
  const along = mix(left.oneMinus(), 1, share);
  const taper = share
    .max(0.0001)
    .pow(0.7)
    .mul(share.oneMinus().max(0.0001).pow(0.45))
    .mul(1.5)
    .mul(left.mul(0.75).add(0.25));
  const width = line.y.mul(line.w).mul(taper);
  const isThin = step(line.w, 0.1);
  const inside = smoothstep(0.5, 0.62, line.y.abs()).oneMinus();

  const object = new Mesh(
    createLines(),
    createGlowPaint({
      positionNode: mix(from, to, along)
        .add(vec3(0, line.z, 0))
        .add(aside.mul(width)),
      colorNode: mix(mix(paint("#f5a623"), paint("#ffe08a"), isThin), vec3(1, 0.98, 0.9), inside),
      opacity: 0.96,
    }),
  );
  let cut: Cut | null = null;

  object.frustumCulled = false; // the paint decides where it is
  object.renderOrder = DRAW_ORDER.effect;

  return {
    object,
    show(pose, seconds) {
      cut = cutAfter(cut, pose, seconds);
      object.visible =
        cut !== null && cut.elapsed > COUNTER.leavesAt + 0.02 && cut.elapsed < LINE_SECONDS;

      if (cut === null || !object.visible) {
        return;
      }

      const reach = OVERSHOOT * stepOf(cut.elapsed, COUNTER.cutsAt - 0.08, LINE_SECONDS);
      const end = pointAhead(cut.to, cut.heading, reach);
      const height = floorHeightAt(cut.to) + WAIST_HEIGHT;

      from.value.set(cut.from.x, height, cut.from.z);
      to.value.set(end.x, height, end.z);
      aside.value.subVectors(to.value, from.value).cross(TO_CAMERA).normalize();
      left.value = 1 - stepOf(cut.elapsed, COUNTER.cutsAt, LINE_SECONDS);
    },
  };
}
