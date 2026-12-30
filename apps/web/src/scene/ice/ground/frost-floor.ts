import { DataTexture, LinearFilter, LinearMipmapLinearFilter, Mesh, PlaneGeometry } from "three";
import { float, mix, positionGeometry, smoothstep, texture, vec3 } from "three/tsl";
import { type Node, RepeatWrapping, type UniformNode } from "three/webgpu";

import { DRAW_ORDER } from "../../drawing/draw-order";
import { createGlowPaint, past, ring } from "../../drawing/paint/brush";
import { paint } from "../../drawing/paint/paint";
import { crystalChance } from "../crystal";
import { ICE } from "../ice-paint";
import { drawSnowflake } from "../snowflake";

const GROUND_HEIGHT = 0.08;
const PIXELS = 256;
const PLATES = 7; // on each side of the picture
const PLATE_METERS = 0.85;

/** The frost goes a little past the reach of the blow, because its border is broken. */
const PAST_THE_REACH = 1.12;

const SPREAD_SECONDS = 0.2;
const RUNE_SECONDS = 1.1;

export interface IceLife {
  /** Seconds since the ice appeared. */
  age: UniformNode<"float", number>;
  /** From 1 to 0 while it goes away. */
  left: UniformNode<"float", number>;
}

/** The middle of a plate, in plates. The picture repeats, so both ends know the same ones. */
function middleOf(column: number, row: number): { x: number; y: number; tone: number } {
  const wrapped = ((row + PLATES) % PLATES) * PLATES + ((column + PLATES) % PLATES);

  return {
    x: column + 0.1 + crystalChance(wrapped, 1) * 0.8,
    y: row + 0.1 + crystalChance(wrapped, 2) * 0.8,
    tone: crystalChance(wrapped, 3),
  };
}

const AROUND = [-1, 0, 1] as const;

/** How far a point is from the closest crack, and the tone of its plate. */
function plateAt(x: number, y: number): readonly [crack: number, tone: number] {
  const near = AROUND.flatMap((down) =>
    AROUND.map((aside) => middleOf(Math.floor(x) + aside, Math.floor(y) + down)),
  )
    .map((middle) => ({ tone: middle.tone, away: Math.hypot(middle.x - x, middle.y - y) }))
    .toSorted((one, other) => one.away - other.away);
  const [first, second] = near;

  return first === undefined || second === undefined
    ? [0, 0]
    : [second.away - first.away, first.tone];
}

/** Broken ice, drawn once: cracks in red and the tone of each plate in green. */
function drawPlates(): DataTexture {
  const pixels = new Uint8Array(PIXELS * PIXELS * 4);

  for (let pixel = 0; pixel < PIXELS * PIXELS; pixel += 1) {
    const x = ((pixel % PIXELS) / PIXELS) * PLATES;
    const y = (Math.floor(pixel / PIXELS) / PIXELS) * PLATES;
    const [crack, tone] = plateAt(x, y);

    pixels.set([Math.min(crack * 2, 1) * 255, tone * 255, 0, 255], pixel * 4);
  }

  const plates = new DataTexture(pixels, PIXELS, PIXELS);

  plates.wrapS = RepeatWrapping;
  plates.wrapT = RepeatWrapping;
  plates.magFilter = LinearFilter;
  plates.minFilter = LinearMipmapLinearFilter;
  plates.generateMipmaps = true;
  plates.needsUpdate = true;

  return plates;
}

let plates: DataTexture | null = null;

/** Every frozen ground shares the same drawing. */
function sharedPlates(): DataTexture {
  plates ??= drawPlates();

  return plates;
}

interface Frost {
  color: Node<"vec3">;
  opacity: Node<"float">;
}

function drawFrost(reach: number, { age, left }: IceLife): Frost {
  const spot = positionGeometry.xy.mul(PAST_THE_REACH);
  const far = spot.length();
  const plate = texture(sharedPlates(), spot.mul(reach / (PLATES * PLATE_METERS)));
  const tone = plate.g;
  const grown = smoothstep(0, SPREAD_SECONDS, age).oneMinus().pow(2).oneMinus();

  // Whole plates are missing at the border, so it looks broken and not cut.
  const border = float(0.86).add(tone.mul(0.24)).mul(grown);
  const inside = past(border.sub(far), 0);
  const rim = past(border.sub(far).negate(), -0.035).mul(inside);
  const cracks = past(plate.r.negate(), -0.07);

  const depth = mix(paint(ICE.light), paint(ICE.blue), smoothstep(0.05, 0.75, far));
  const water = mix(depth, paint(ICE.deep), smoothstep(0.6, 1.1, far).mul(0.75));
  const frozen = mix(water, paint(ICE.light), tone.mul(tone).mul(0.5));

  const glowing = smoothstep(0.1, RUNE_SECONDS, age).oneMinus();
  const rune = past(drawSnowflake(spot.div(0.84), 0.024, 0.26), 0).mul(glowing.mul(0.75).add(0.25));
  const wave = ring(far, age.mul(3.4), float(0.05)).mul(smoothstep(0.2, 0.42, age).oneMinus());
  const white = cracks.mul(0.75).max(rim).max(rune).max(wave);

  return {
    color: mix(frozen, vec3(1), white),
    opacity: inside
      .mul(mix(0.88, 1, white))
      .max(wave)
      .mul(left),
  };
}

/** The ground turns into broken ice, with a snowflake that shines when the blow arrives. */
export function createFrostFloor(reach: number, life: IceLife): Mesh {
  const { color, opacity } = drawFrost(reach, life);
  const floor = new Mesh(
    new PlaneGeometry(2, 2),
    createGlowPaint({ colorNode: color, opacityNode: opacity }),
  );

  floor.rotation.x = -Math.PI / 2;
  floor.position.y = GROUND_HEIGHT;
  floor.scale.setScalar(reach * PAST_THE_REACH);
  floor.renderOrder = DRAW_ORDER.mark;

  return floor;
}
