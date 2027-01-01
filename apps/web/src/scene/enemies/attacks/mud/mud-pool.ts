import { floorHeightAt, PUDDLE, type Puddle } from "@nelcota/game";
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
  vec2,
} from "three/tsl";
import type { Node } from "three/webgpu";

import { DRAW_ORDER } from "../../../drawing/draw-order";
import { brushNoise, createGlowPaint, past, ring } from "../../../drawing/paint/brush";
import { paint } from "../../../drawing/paint/paint";

/** Under the marks that warn of a blow, and over the grass. In meters. */
const HEIGHT = 0.1;
/** The same thin red line of every danger on the ground. */
const LINE_METERS = 0.07;
const SHADE_METERS = 0.27;
const SHADE_OPACITY = 0.34;
/** The mud is thinner near the line, which has to show over it. */
const SHORE_METERS = 0.55;
const MUD_OPACITY = { shore: 0.35, middle: 0.62 };

const GROWS_SECONDS = 0.18;
/** In its last seconds the line breaks and the mud gets thinner, so nobody is surprised. */
const DRIES_SECONDS = 2;
const PIECES = 11;
const GAP_SHARE = 0.4;

/** Each bubble: its place, in shares of the radius, its size in meters and when it begins. */
const BUBBLES = [
  { x: -0.42, y: 0.3, meters: 0.3, startsAt: 0 },
  { x: 0.38, y: 0.42, meters: 0.22, startsAt: 0.35 },
  { x: 0.5, y: -0.28, meters: 0.32, startsAt: 0.62 },
  { x: -0.22, y: -0.5, meters: 0.24, startsAt: 0.18 },
  { x: 0.02, y: 0, meters: 0.36, startsAt: 0.8 },
] as const;

/** Mud of the match, at the moment of the picture. */
export type ShownPuddle = Puddle & { readonly seconds: number };

export interface MudPool {
  object: Mesh;
  show: (puddle: ShownPuddle) => void;
}

interface Layer {
  readonly color: Node<"vec3">;
  readonly opacity: Node<"float">;
}

/** Thin circles that grow and break, one after the other. */
function bubblesAt(spot: Node<"vec2">, seconds: Node<"float">): Node<"float"> {
  return BUBBLES.reduce<Node<"float">>((light, { x, y, meters, startsAt }) => {
    const share = fract(seconds.mul(0.7).add(startsAt));
    const reach = spot.sub(vec2(x, y).mul(PUDDLE.radius)).length();

    return light.max(ring(reach, share.mul(meters), float(0.045)).mul(share.oneMinus()));
  }, float(0));
}

/** One paint over another one, in the same material. */
function lay(under: Layer, color: Node<"vec3">, opacity: Node<"float">): Layer {
  const whole = opacity.add(under.opacity.mul(opacity.oneMinus()));

  return { color: mix(under.color, color, opacity.div(whole.max(0.0001))), opacity: whole };
}

/** Mud with a thin red line exactly where it begins to hurt. It never fills, because it does not land. */
export function createMudPoolMaker(): () => MudPool {
  const geometry = new PlaneGeometry(PUDDLE.radius * 2, PUDDLE.radius * 2);

  return () => {
    const seconds = uniform(0);
    const grown = uniform(1);
    /** From 1 to 0 in its last seconds. */
    const wetness = uniform(1);
    const spot = positionGeometry.xy;
    const gap = grown.mul(PUDDLE.radius).sub(spot.length());

    const mud = mix(
      paint("#3a2812"),
      paint("#5f7d1f"),
      past(brushNoise(spot.mul(1.1).add(seconds.mul(0.12))), 0.55),
    );
    const depth = mix(MUD_OPACITY.shore, MUD_OPACITY.middle, smoothstep(0, SHORE_METERS, gap));
    const bubbles = bubblesAt(spot, seconds).mul(past(gap, LINE_METERS));
    const shade = smoothstep(SHADE_METERS, 0, gap).mul(SHADE_OPACITY);
    const piece = step(
      GAP_SHARE,
      fract(
        atan(spot.y, spot.x)
          .div(Math.PI * 2)
          .mul(PIECES),
      ),
    );
    const line = past(gap, LINE_METERS)
      .oneMinus()
      .mul(mix(piece, 1, step(1, wetness)));

    const wet = lay({ color: mud, opacity: depth.mul(wetness) }, paint("#b9d86a"), bubbles);
    const shaded = lay(wet, paint("#1a0814"), shade);
    const pool = lay(shaded, paint("#ff382b"), line);

    const object = new Mesh(
      geometry,
      createGlowPaint({ colorNode: pool.color, opacityNode: pool.opacity.mul(past(gap, 0)) }),
    );

    object.rotation.x = -Math.PI / 2;
    object.renderOrder = DRAW_ORDER.print;

    return {
      object,
      show({ x, z, seconds: age }) {
        seconds.value = age + x; // no two of them bubble together
        grown.value = Math.min(age / GROWS_SECONDS, 1);
        wetness.value = Math.min((PUDDLE.lastsSeconds - age) / DRIES_SECONDS, 1);
        object.position.set(x, Math.max(floorHeightAt({ x, z }), 0) + HEIGHT, z);
      },
    };
  };
}
