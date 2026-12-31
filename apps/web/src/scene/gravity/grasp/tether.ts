import { Mesh, type Object3D, PlaneGeometry, Vector3 } from "three";
import { cross, mix, positionGeometry, sin, smoothstep, uniform, vec2, vec3 } from "three/tsl";

import { DRAW_ORDER } from "../../drawing/draw-order";
import { brushNoise, createGlowPaint, past } from "../../drawing/paint/brush";
import { paint } from "../../drawing/paint/paint";
import { ECLIPSE } from "../../eclipse/eclipse-paint";
import { TO_CAMERA } from "../../view/camera";

/** The parts of the curve, from the wand to who floats. */
const PARTS = 28;
const WIDTH_METERS = 0.15;

/** How high the middle of the curve goes over a straight line, for each meter of it. */
const BEND_PER_METER = 0.14;
const OPENS_PER_SECOND = 7;

/** The wand of somebody, and the middle of who it holds. */
export interface Pull {
  readonly orb: Object3D;
  readonly to: { readonly x: number; readonly y: number; readonly z: number };
  readonly seconds: number;
}

export interface Tether {
  readonly object: Mesh;
  show: (pull: Pull) => void;
}

/** The thread of light with which the wand holds somebody in the air. */
export function createTether(): Tether {
  const from = uniform(new Vector3());
  const middle = uniform(new Vector3());
  const to = uniform(new Vector3());
  const age = uniform(0);
  const opened = uniform(0);
  const along = positionGeometry.x.add(0.5);
  const side = positionGeometry.y.mul(2);
  const reached = along.mul(opened);
  const [first, second] = [mix(from, middle, reached), mix(middle, to, reached)];
  const way = second.sub(first).add(vec3(0, 0.0001, 0));
  const aside = cross(way.normalize(), vec3(TO_CAMERA)).normalize();
  // Two waves run to who floats, and the ends stay in their places.
  const wave = sin(along.mul(15).sub(age.mul(17)))
    .add(sin(along.mul(27).sub(age.mul(29))).mul(0.5))
    .mul(sin(along.mul(Math.PI)))
    .mul(0.09);
  const width = brushNoise(vec2(along.mul(5).sub(age.mul(5)), age))
    .mul(0.9)
    .add(0.35)
    .mul(WIDTH_METERS);
  const edge = side.abs().oneMinus();
  const heart = past(edge, 0.66);
  const object = new Mesh(
    new PlaneGeometry(1, 1, PARTS, 1),
    createGlowPaint({
      positionNode: mix(first, second, reached).add(aside.mul(side.mul(width).add(wave))),
      colorNode: mix(
        mix(paint(ECLIPSE.violet), paint(ECLIPSE.pale), past(edge, 0.3)),
        paint(ECLIPSE.light),
        heart,
      ),
      opacityNode: past(edge, 0)
        .mul(smoothstep(0, 0.08, along))
        .mul(0.92),
      depthTest: false, // a boss is wide, and would hide where the thread ends
    }),
  );

  object.frustumCulled = false; // the paint decides where it is
  object.renderOrder = DRAW_ORDER.effect;

  return {
    object,
    show({ orb, to: place, seconds }) {
      orb.getWorldPosition(from.value);
      to.value.set(place.x, place.y, place.z);
      middle.value.lerpVectors(from.value, to.value, 0.5);
      middle.value.y += from.value.distanceTo(to.value) * BEND_PER_METER;
      age.value = seconds;
      opened.value = Math.min(seconds * OPENS_PER_SECOND, 1);
    },
  };
}
