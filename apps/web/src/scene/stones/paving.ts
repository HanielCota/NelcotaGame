import { type Slab, SLABS, STONE_CIRCLE, SUN_SLAB_RADIUS } from "@nelcota/game";
import { Color, MathUtils, Mesh, Vector3 } from "three";
import { attribute, float, mix, mx_noise_float, positionWorld, smoothstep, vec2 } from "three/tsl";
import type { Node } from "three/webgpu";

import { OUTLINE_COLOR } from "../drawing/paint/outline";
import { paint } from "../drawing/paint/paint";
import { createToonPaint } from "../drawing/paint/toon";
import { PaintedShape } from "../drawing/painted-shape";
import { runeLight } from "./rune-light";

const TONES = ["#a9aca0", "#989f97", "#b9b8a8"] as const;
const SUN_TONE = "#c4c1ad";

const GAP_METERS = 0.12;
const EDGE_METERS = 0.07; // the border of a slab is worn round
const INK_METERS = 0.045;
const GROUND_METERS = 0.015; // the ink lies just above the ground
const ARC_STEPS = 4;
const SUN_RAYS = 12;

/** The border of a slab seen from above, in the direction of the angles. */
type Border = Vector3[];

function pointAt(radius: number, angle: number): Vector3 {
  return new Vector3(
    STONE_CIRCLE.x + Math.cos(angle) * radius,
    0,
    STONE_CIRCLE.z + Math.sin(angle) * radius,
  );
}

/** Each corner moves a little, so no slab looks cut by a machine. */
function borderOf({ inner, outer, from, to, tone }: Slab): Border {
  const uneven = (key: number): number =>
    (MathUtils.seededRandom(Math.round(tone * 1e6) + key) - 0.5) * 0.16;

  const side = (radius: number, start: number, end: number, key: number): Border => {
    const gap = (GAP_METERS / radius) * Math.sign(end - start);

    return Array.from({ length: ARC_STEPS + 1 }, (_, step) =>
      pointAt(
        radius + uneven(key + step),
        MathUtils.lerp(start + gap, end - gap, step / ARC_STEPS) + uneven(key + step + 50) / radius,
      ),
    );
  };

  return [...side(outer - GAP_METERS, from, to, 1), ...side(inner + GAP_METERS, to, from, 20)];
}

function middleOf(border: Border): Vector3 {
  return border.reduce((sum, point) => sum.add(point), new Vector3()).divideScalar(border.length);
}

/** The same border, moved to the middle of the slab and lifted. A negative inset makes it bigger. */
function moved(border: Border, middle: Vector3, inset: number, height: number): Border {
  return border.map((point) => {
    const inward = middle.clone().sub(point).setLength(inset);

    return point
      .clone()
      .add(inset < 0 ? inward.negate() : inward)
      .setY(height);
  });
}

function addBand(shape: PaintedShape, upper: Border, lower: Border, color: Color): void {
  upper.forEach((point, index) => {
    const next = (index + 1) % upper.length;
    const [nextUpper, below, nextBelow] = [upper[next], lower[index], lower[next]];

    if (nextUpper === undefined || below === undefined || nextBelow === undefined) {
      return;
    }

    shape.addQuad([nextUpper, point], [nextBelow, below], color);
  });
}

/** A flat stone with a worn border, a short side and a line of ink where it meets the grass. */
function addSlab(shape: PaintedShape, border: Border, tone: string, height: number): void {
  const middle = middleOf(border);
  const color = new Color(tone);
  const top = moved(border, middle, EDGE_METERS, height);
  const shoulder = moved(border, middle, 0, height - EDGE_METERS * 0.6);
  const foot = moved(border, middle, 0, GROUND_METERS);
  const ink = moved(border, middle, -INK_METERS, GROUND_METERS);
  const center = middle.clone().setY(height);

  top.forEach((point, index) => {
    shape.addTriangle([center, top[(index + 1) % top.length] ?? point, point], color);
  });
  addBand(shape, top, shoulder, color.clone().multiplyScalar(1.12));
  addBand(shape, shoulder, foot, color.clone().multiplyScalar(0.62));
  addBand(shape, foot, ink, new Color(OUTLINE_COLOR));
}

/** Meters to the lines of the carved sun: one circle and its rays. */
function distanceToSun(): Node<"float"> {
  const uneven = mx_noise_float(positionWorld.xz.mul(1.9)).mul(0.07);
  const fromMiddle = positionWorld.xz.sub(vec2(STONE_CIRCLE.x, STONE_CIRCLE.z)).add(uneven);
  const reach = fromMiddle.length();
  const turn = fromMiddle.y.atan(fromMiddle.x).div(Math.PI * 2);
  const besideRay = turn
    .mul(SUN_RAYS)
    .fract()
    .sub(0.5)
    .abs()
    .mul(reach)
    .mul((Math.PI * 2) / SUN_RAYS);
  const outsideRay = float(1.02).sub(reach).max(reach.sub(1.95));

  return reach.sub(0.74).abs().min(besideRay.max(outsideRay));
}

/** The floor of the last fight: slabs in circles, with grass between them. */
export function createPaving(): Mesh {
  const shape = new PaintedShape();
  const sun = Array.from({ length: 40 }, (_, step) =>
    pointAt(
      SUN_SLAB_RADIUS - GAP_METERS + (MathUtils.seededRandom(step + 900) - 0.5) * 0.06,
      (step / 40) * Math.PI * 2,
    ),
  );

  addSlab(shape, sun, SUN_TONE, 0.12);

  for (const slab of SLABS) {
    const tone = TONES[Math.floor(slab.tone * 97) % TONES.length] ?? TONES[0];

    addSlab(shape, borderOf(slab), tone, 0.06 + slab.tone * 0.05);
  }

  const place = positionWorld.xz;
  const stains = smoothstep(0.2, 0.24, mx_noise_float(place.mul(1.15).add(4)));
  const moss = smoothstep(0.5, 0.54, mx_noise_float(place.mul(1.7).add(21)));
  const stone = attribute<"vec3">("color", "vec3");
  const stained = mix(stone, stone.mul(0.92), stains);
  const aged = mix(stained, paint("#93a860"), moss.mul(0.5));
  const carved = smoothstep(0.045, 0.075, distanceToSun()).oneMinus();

  const paving = new Mesh(
    shape.build(),
    createToonPaint({
      colorNode: mix(aged, paint("#7a6a4c"), carved),
      emissiveNode: runeLight.mul(smoothstep(0.01, 0.045, distanceToSun()).oneMinus()),
    }),
  );

  paving.receiveShadow = true;

  return paving;
}
