import { floorHeightAt, PUDDLE, type Puddle } from "@nelcota/game";
import { MathUtils, Mesh, PlaneGeometry } from "three";
import { float, fract, mix, positionGeometry, uniform, vec2 } from "three/tsl";
import type { Node } from "three/webgpu";

import { DRAW_ORDER } from "../../../drawing/draw-order";
import { brushNoise, createGlowPaint, past, ring } from "../../../drawing/paint/brush";
import { paint } from "../../../drawing/paint/paint";

/** Under the marks that warn of a blow, and over the grass. In meters. */
const HEIGHT = 0.1;
const BORDER_METERS = 0.2;
const FOAM_METERS = 0.5;

const GROWS_SECONDS = 0.18;
/** In its last seconds it blinks, so nobody is surprised when it is gone. */
const DRIES_SECONDS = 2;
const BLINK = 9; // in radians per second
const PALEST = 0.35;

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

/** Thin circles that grow and break, one after the other. */
function bubblesAt(spot: Node<"vec2">, seconds: Node<"float">): Node<"float"> {
  return BUBBLES.reduce<Node<"float">>((light, { x, y, meters, startsAt }) => {
    const share = fract(seconds.mul(0.7).add(startsAt));
    const reach = spot.sub(vec2(x, y).mul(PUDDLE.radius)).length();

    return light.max(ring(reach, share.mul(meters), float(0.045)).mul(share.oneMinus()));
  }, float(0));
}

/** Poison green with a light border exactly where it begins to hurt, so it is not one more dark spot. */
export function createMudPoolMaker(): () => MudPool {
  const geometry = new PlaneGeometry(PUDDLE.radius * 2, PUDDLE.radius * 2);

  return () => {
    const seconds = uniform(0);
    const grown = uniform(1);
    const strength = uniform(1);
    const spot = positionGeometry.xy;
    const gap = grown.mul(PUDDLE.radius).sub(spot.length());

    const mud = mix(
      paint("#33401a"),
      paint("#5f7d1f"),
      past(brushNoise(spot.mul(1.1).add(seconds.mul(0.12))), 0.55),
    );
    const foam = past(gap, FOAM_METERS).oneMinus();
    const border = past(gap, BORDER_METERS).oneMinus();
    const wet = mix(mud, paint("#8fbf2a"), foam.mul(0.55).max(bubblesAt(spot, seconds)));

    const object = new Mesh(
      geometry,
      createGlowPaint({
        colorNode: mix(wet, paint("#d4ff5c"), border),
        opacityNode: mix(0.82, 1, border).mul(past(gap, 0)).mul(strength),
      }),
    );

    object.rotation.x = -Math.PI / 2;
    object.renderOrder = DRAW_ORDER.print;

    return {
      object,
      show({ x, z, seconds: age }) {
        const left = PUDDLE.lastsSeconds - age;
        const blink = MathUtils.lerp(
          PALEST,
          1,
          0.5 + 0.5 * Math.cos((DRIES_SECONDS - left) * BLINK),
        );

        seconds.value = age + x; // no two of them bubble together
        grown.value = Math.min(age / GROWS_SECONDS, 1);
        strength.value = left < DRIES_SECONDS ? blink : 1;
        object.position.set(x, Math.max(floorHeightAt({ x, z }), 0) + HEIGHT, z);
      },
    };
  };
}
