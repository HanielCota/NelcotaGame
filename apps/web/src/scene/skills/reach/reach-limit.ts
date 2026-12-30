import type { GroundPoint } from "@nelcota/game";
import { Mesh, type Object3D } from "three";
import { attribute, fract, mix, uniform } from "three/tsl";

import { DRAW_ORDER } from "../../drawing/draw-order";
import { createGlowPaint, past } from "../../drawing/paint/brush";
import { paint } from "../../drawing/paint/paint";
import { createGroundCloth } from "./ground-cloth";

const SLICES = 120;
const DASHES = 64;

/** The band has a dark line on each side of the light one. */
const BAND_METERS = 0.14;
const LIGHT_SHARE = 0.5;

export interface ReachLimit {
  object: Object3D;
  show: (middle: GroundPoint, meters: number, open: number) => void;
}

/** A broken circle on the ground: a skill cannot be sent farther than this. */
export function createReachLimit(): ReachLimit {
  const cloth = createGroundCloth(SLICES, 1);
  const open = uniform(0);
  const place = attribute<"vec2">("place", "vec2");
  const dash = past(fract(place.x.mul(DASHES)), 0.4);
  const light = past(place.y.abs().negate(), -LIGHT_SHARE);
  const object = new Mesh(
    cloth.shape,
    createGlowPaint({
      colorNode: mix(paint("#2b1a12"), paint("#fff3cf"), light),
      opacityNode: dash.mul(mix(0.2, 0.55, light)).mul(open),
    }),
  );

  object.renderOrder = DRAW_ORDER.mark;
  object.frustumCulled = false; // its shape changes in every picture

  return {
    object,
    show(middle, meters, share) {
      cloth.lay((point, along, across) => {
        const angle = along * Math.PI * 2;
        const radius = meters + BAND_METERS * (across - 0.5);

        point.first = along;
        point.second = across * 2 - 1;
        point.x = middle.x + Math.sin(angle) * radius;
        point.z = middle.z + Math.cos(angle) * radius;
      });
      open.value = share;
    },
  };
}
