import { type GroundPoint, headingTo, metersBetween, TOTAL_ECLIPSE } from "@nelcota/game";
import { Mesh } from "three";
import { attribute, fract, mix, smoothstep, step, uniform } from "three/tsl";

import { DRAW_ORDER } from "../../drawing/draw-order";
import { createGlowPaint, past } from "../../drawing/paint/brush";
import { paint } from "../../drawing/paint/paint";
import { createGroundCloth } from "../../skills/reach/ground-cloth";
import { ECLIPSE } from "../eclipse-paint";
import type { EclipseMoment } from "./moments";

const COLUMNS = 40;
const ROWS = 6;

const LINE_METERS = 0.07;
const ARROW_METERS = 1.7;

export interface FireLane {
  object: Mesh;
  show: (moment: EclipseMoment, way: { from: GroundPoint; to: GroundPoint }) => void;
}

/** The ground that the light will burn. Its borders are the ones of the blow, and not of the drawing. */
export function createFireLane(): FireLane {
  const cloth = createGroundCloth(COLUMNS, ROWS);
  const open = uniform(0);
  const length = uniform(1);
  const age = uniform(0);
  const place = attribute<"vec2">("place", "vec2");
  const aside = place.y.abs();
  const { halfWidth } = TOTAL_ECLIPSE;
  const inside = aside.negate().add(halfWidth);
  const drawn = step(place.x, length.mul(open));
  const borders = past(inside.negate().add(LINE_METERS), 0).max(
    past(place.x.sub(length).add(LINE_METERS), 0),
  );
  const turns = place.x.add(aside.mul(0.8)).div(ARROW_METERS).sub(age.mul(1.6));
  const arrows = past(fract(turns).sub(0.5).abs().negate(), -0.07).mul(
    smoothstep(halfWidth * 0.75, halfWidth * 0.2, aside),
  );
  const lines = borders.max(arrows.mul(0.6));
  const object = new Mesh(
    cloth.shape,
    createGlowPaint({
      colorNode: mix(paint(ECLIPSE.deep), paint(ECLIPSE.light), lines),
      opacityNode: lines
        .mul(0.85)
        .max(smoothstep(halfWidth, 0, inside).mul(0.35).add(0.1))
        .mul(drawn)
        .mul(smoothstep(0, 0.3, open)),
    }),
  );

  object.renderOrder = DRAW_ORDER.mark;
  object.frustumCulled = false; // its shape changes in every picture

  return {
    object,
    show({ lane, seconds }, { from, to }) {
      object.visible = lane > 0;

      if (!object.visible) {
        return;
      }

      const meters = metersBetween(from, to);
      const heading = headingTo(from, to);
      const [sin, cos] = [Math.sin(heading), Math.cos(heading)];

      // `first` goes ahead from the black sun, in meters, and `second` to its left.
      cloth.lay((point, along, across) => {
        point.first = meters * along;
        point.second = halfWidth * (across * 2 - 1);
        point.x = from.x + sin * point.first + cos * point.second;
        point.z = from.z + cos * point.first - sin * point.second;
      });
      open.value = lane;
      length.value = meters;
      age.value = seconds;
    },
  };
}
