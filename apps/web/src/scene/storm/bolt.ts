import type { Vector3 } from "three";
import { Mesh, PlaneGeometry, Vector3 as Point } from "three";
import {
  cross,
  floor,
  fract,
  hash,
  mix,
  normalize,
  positionGeometry,
  uniform,
  vec3,
} from "three/tsl";
import type { Node } from "three/webgpu";

import { DRAW_ORDER } from "../drawing/draw-order";
import { createGlowPaint, past } from "../drawing/paint/brush";
import { paint } from "../drawing/paint/paint";
import { TO_CAMERA } from "../view/camera";
import { STORM } from "./storm-paint";

const CORNERS = 14;

/** How many times in each second the lightning takes another way. */
const CHANGES_PER_SECOND = 18;

export interface BoltLook {
  /** Half of its width in the thickest place, in meters. */
  readonly width: number;
  /** How far the corners go to the sides, in meters. */
  readonly spread: number;
  /** From the border to the middle. */
  readonly colors?: readonly [border: string, middle: string];
}

export interface Bolt {
  readonly object: Mesh;
  readonly stretch: (from: Vector3, to: Vector3) => void;
  /** `share` goes from 1, whole, to 0, gone. */
  readonly show: (share: number, seconds: number) => void;
}

/** Another number for each corner, from -1 to 1, which jumps and never slides. */
function corner(place: Node<"float">, moment: Node<"float">): Node<"float"> {
  const before = floor(place);
  const at = (index: Node<"float">): Node<"float"> =>
    hash(index.add(moment.mul(31)))
      .mul(2)
      .sub(1);

  return mix(at(before), at(before.add(1)), fract(place));
}

/** A line of lightning between two places, always turned to the camera. */
export function createBolt({ width, spread, colors = [STORM.gold, STORM.white] }: BoltLook): Bolt {
  const from = uniform(new Point());
  const to = uniform(new Point());
  const left = uniform(0);
  const age = uniform(0);
  const along = positionGeometry.x;
  const across = positionGeometry.y;
  const side = normalize(cross(to.sub(from).add(vec3(0.0001, 0, 0)), vec3(TO_CAMERA)));
  // Both ends stay where they are.
  const loose = along.mul(Math.PI).sin().pow(0.6);
  const zigzag = corner(along.mul(CORNERS), floor(age.mul(CHANGES_PER_SECOND)));
  const object = new Mesh(
    new PlaneGeometry(1, 2, CORNERS, 1).translate(0.5, 0, 0),
    createGlowPaint({
      positionNode: mix(from, to, along).add(
        side.mul(zigzag.mul(loose).mul(spread).add(across.mul(left).mul(width))),
      ),
      colorNode: mix(paint(colors[0]), paint(colors[1]), past(across.abs().oneMinus(), 0.55)),
      opacityNode: past(across.abs().oneMinus(), 0.08).mul(left.min(0.35).div(0.35)),
    }),
  );

  object.renderOrder = DRAW_ORDER.effect;
  object.frustumCulled = false; // the paint decides where it is

  return {
    object,
    stretch(start, end) {
      from.value.copy(start);
      to.value.copy(end);
    },
    show(share, seconds) {
      left.value = share;
      age.value += seconds;
      object.visible = share > 0.01;
    },
  };
}
