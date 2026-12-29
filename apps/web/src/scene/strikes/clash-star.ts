import { floorHeightAt, type GroundPoint } from "@nelcota/game";
import { Mesh, PlaneGeometry } from "three";
import { atan, mix, mod, positionGeometry, smoothstep, uniform, vec3 } from "three/tsl";
import type { Node } from "three/webgpu";

import { DRAW_ORDER } from "../drawing/draw-order";
import { createGlowPaint, past } from "../drawing/paint/brush";
import { paint } from "../drawing/paint/paint";
import { FACING_CAMERA } from "../view/camera";

const STAR_SECONDS = 0.3;

export interface ClashStar {
  object: Mesh;
  flash: (place: GroundPoint, look: { height: number; size: number; turn: number }) => void;
  show: (seconds: number) => void;
}

interface Splinters {
  count: number;
  aside: number;
  start: Node<"float">;
  end: Node<"float">;
  width: Node<"float">;
}

const spot = positionGeometry.xy;
const reach = spot.length();

/** Splinters around the middle, sharp at both ends. More than 0 is inside one of them. */
function splinters({ count, aside, start, end, width }: Splinters): Node<"float"> {
  const slice = (Math.PI * 2) / count;
  const angle = atan(spot.y, spot.x).add(aside + Math.PI * 2 + slice / 2);
  const turn = mod(angle, slice).sub(slice / 2);

  // The middle empties until the start passes the end, and then nothing of them is left.
  const length = end.sub(start).max(0.0001);
  const share = turn.cos().mul(reach).sub(start).div(length).clamp(0.0001, 1);

  return width.mul(share.pow(0.4)).mul(share.oneMinus()).mul(1.6).sub(turn.sin().abs().mul(reach));
}

/** The flash of steel against something hard. It looks at the camera. */
export function createClashStar(): ClashStar {
  const age = uniform(1);

  // It is born large and then its middle empties.
  const grown = age.mul(3).min(1).oneMinus().pow(2).oneMinus().mul(0.28).add(0.72);
  const start = smoothstep(0.15, 1, age).mul(grown).mul(0.85);
  const left = age.mul(-0.7).add(1);
  const long = splinters({ count: 4, aside: 0, start, end: grown, width: left.mul(0.105) });
  const middle = splinters({
    count: 4,
    aside: 0.78,
    start: start.mul(0.8),
    end: grown.mul(0.62),
    width: left.mul(0.07),
  });
  const short = splinters({
    count: 8,
    aside: 0.36,
    start: start.mul(0.7),
    end: grown.mul(0.42),
    width: left.mul(0.045),
  });
  const heart = smoothstep(0.1, 0.45, age).oneMinus().mul(0.17).sub(reach);
  const edge = long.max(middle).max(short).max(heart);
  const body = past(edge, 0);
  const wave = past(
    age
      .oneMinus()
      .mul(0.022)
      .sub(reach.sub(age.mul(0.6).add(0.3)).abs()),
    0,
  );
  const orange = mix(paint("#f08a1c"), paint("#ffd34d"), past(edge, 0.012));
  const steel = mix(orange, vec3(1, 0.98, 0.9), past(edge, 0.026));

  const object = new Mesh(
    new PlaneGeometry(2, 2),
    createGlowPaint({
      depthTest: false,
      colorNode: mix(vec3(1, 0.9, 0.55), steel, body),
      opacityNode: body.max(wave),
    }),
  );

  object.renderOrder = DRAW_ORDER.front;
  object.frustumCulled = false;

  return {
    object,
    flash({ x, z }, { height, size, turn }) {
      age.value = 0;
      object.position.set(x, floorHeightAt({ x, z }) + height, z);
      object.quaternion.copy(FACING_CAMERA);
      object.rotateZ(turn);
      object.scale.setScalar(size);
    },
    show(seconds) {
      object.visible = age.value < 1;
      age.value += seconds / STAR_SECONDS;
    },
  };
}
