import {
  exp,
  float,
  floor,
  fract,
  hash,
  mix,
  mx_noise_float,
  sin,
  smoothstep,
  time,
  vec2,
} from "three/tsl";
import type { Node } from "three/webgpu";

import { paint } from "../drawing/paint/paint";
import type { WaterHere } from "../terrain/terrain-mask";
import { bend, carry, type WaterPattern } from "./water-pattern";

const LIGHT_REPEATS = 0.2; // for each meter
const FOAM_REPEATS = 0.17;
const GLINT_METERS = 3.1;

/** A narrow brook that nobody crosses is as blue as a lagoon this far from the shore. */
const DEEP_LOOK_METERS = 2.9;

/** A wide bank of sand under the water stays as light as its shore, so people see where to walk. */
const SHALLOW_LOOK_METERS = 1.3;
const FAR_LOOK_METERS = 100;

export interface WaterPoint extends WaterHere {
  place: Node<"vec2">;
  /** Meters from the shore, from 0 on. */
  away: Node<"float">;
}

/** From the sand that is seen through the shallows to the blue of the middle, without steps. */
function paintDepth(away: Node<"float">): Node<"vec3"> {
  const shallow = mix(paint("#e2cb95"), paint("#7fe3d2"), smoothstep(0, 0.75, away));
  const bright = mix(shallow, paint("#2cc0cc"), smoothstep(0.5, 1.9, away));
  const blue = mix(bright, paint("#1a8fc9"), smoothstep(1.7, 3.6, away));

  return mix(blue, paint("#1669b0"), smoothstep(3.2, 6, away));
}

/** The net of light bends with the waves and fades where the bottom is far. */
function paintLight({ place, away, current }: WaterPoint, { light }: WaterPattern): Node<"float"> {
  const bent = place.add(bend(place));
  const net = carry(bent, current, (at) =>
    light(at.mul(LIGHT_REPEATS).add(vec2(time.mul(0.006), time.mul(0.004)))),
  );
  const patches = mx_noise_float(place.mul(0.22).add(time.mul(0.05)))
    .mul(0.6)
    .add(0.75);
  const reach = exp(away.mul(-0.75))
    .mul(0.85)
    .add(0.012)
    .mul(smoothstep(0.05, 0.5, away));

  return net.mul(patches).mul(reach);
}

/** A white border that breathes on the sand, and thin waves that come to it and disappear. */
function paintFoam({ place, away, current }: WaterPoint, { foam }: WaterPattern): Node<"float"> {
  const bent = place.add(bend(place).mul(0.5));
  const lace = carry(bent, current, (at) => foam(at.mul(FOAM_REPEATS)));
  const uneven = mx_noise_float(place.mul(0.5));
  const breath = sin(time.mul(0.9).add(uneven.mul(5))).mul(0.045);
  const border = smoothstep(-0.02, 0.02, breath.add(0.12).add(lace.sub(0.5).mul(0.09)).sub(away));

  const coming = fract(time.mul(0.13).add(uneven.mul(0.6)));
  const wave = mix(float(1.05), float(0.12), coming);
  const width = sin(coming.mul(Math.PI)).mul(0.05).max(0.0001);
  const line = smoothstep(
    width.mul(0.4),
    width,
    away.sub(wave).add(lace.mul(0.08)).abs(),
  ).oneMinus();
  const torn = smoothstep(-0.25, 0.1, mx_noise_float(place.mul(0.9).add(time.mul(0.08))));

  return border.max(line.mul(torn).mul(width.mul(16)));
}

/** The white threads that a brook pulls along. */
function paintRapids({ place, away, current }: WaterPoint, { foam }: WaterPattern): Node<"float"> {
  const along = current.div(current.length().max(0.001)); // still water has no direction
  const lace = carry(place, current, (at) => {
    const forward = at.dot(along).mul(0.09);
    const sideways = at.dot(vec2(along.y.negate(), along.x)).mul(0.34);

    return foam(vec2(forward, sideways));
  });

  return smoothstep(0.7, 1, lace)
    .mul(smoothstep(0.7, 1, current.length()))
    .mul(smoothstep(0.15, 0.6, away))
    .mul(0.4);
}

/** Small stars of sun that light up and go out, one in each square, each at its own moment. */
function paintGlints({ place, away }: WaterPoint): Node<"float"> {
  const square = floor(place.div(GLINT_METERS));
  const number = square.x.add(square.y.mul(157)).add(20_000);
  const middle = vec2(hash(number), hash(number.add(7919)))
    .mul(0.6)
    .add(0.2);
  const from = place.div(GLINT_METERS).sub(square).sub(middle).mul(GLINT_METERS);
  const moment = sin(time.mul(0.8).add(hash(number.add(3571)).mul(Math.PI * 2)));
  const lit = smoothstep(0.86, 1, moment);
  const arms = from.x.abs().mul(from.y.abs()).mul(420).add(from.length().mul(6.5));

  return smoothstep(0.2, 1, arms.div(lit.add(0.001)))
    .oneMinus()
    .mul(lit)
    .mul(smoothstep(0.8, 1.6, away));
}

/** The lagoon and the brook: clean enough to see the sand. */
export function paintClearWater(point: WaterPoint, pattern: WaterPattern): Node<"vec3"> {
  const { place, away, deepness } = point;
  const reached = away.min(mix(SHALLOW_LOOK_METERS, FAR_LOOK_METERS, deepness));
  const seen = reached.max(deepness.mul(DEEP_LOOK_METERS));
  const bent = seen.add(bend(place.mul(0.6)).x.mul(2.2)).max(0);
  const lit = paintDepth(bent).add(paint("#f1fbd0").mul(paintLight(point, pattern)));
  const white = paintFoam(point, pattern).max(paintRapids(point, pattern)).max(paintGlints(point));

  return mix(lit, paint("#fbfffb"), white);
}
