import { type BossWatch, type GroundPoint, LEASH_METERS } from "@nelcota/game";
import { Color, MathUtils, Mesh, RingGeometry } from "three";
import { atan, fract, mix, positionGeometry, smoothstep, uniform } from "three/tsl";

import { DRAW_ORDER } from "../drawing/draw-order";
import { createGlowPaint, past } from "../drawing/paint/brush";
import { paint } from "../drawing/paint/paint";
import { MARK_HEIGHT } from "../training/danger-mark";

/** The line, with a dark edge, and the light that fades to the outside of it. In meters. */
const HALF_LINE = 0.13;
const HALF_EDGE = 0.24;
const GLOW_METERS = 2.4;

const PIECES = 128;
const DASHES = 56;
const DASH_SHARE = 0.7;
const OPEN_PER_SECOND = 7;

/** Neither the red of a blow nor the yellow of the goal. The other one is the green of the health. */
const TONES: Readonly<Record<BossWatch, Color>> = {
  fighting: new Color("#b52cff"),
  retreating: new Color("#46e03a"),
};

export interface BossArea {
  object: Mesh;
  show: (home: GroundPoint, watch: BossWatch, seconds: number) => void;
}

/** The circle that a boss never leaves. Out of it, the boss goes back to its place and heals. */
export function createBossArea(): BossArea {
  const tone = uniform(new Color());
  const open = uniform(0);
  const spot = positionGeometry.xy;
  const beyond = spot.length().sub(LEASH_METERS);
  const gap = beyond.abs().negate();
  const dash = past(
    fract(
      atan(spot.y, spot.x)
        .div(Math.PI * 2)
        .mul(DASHES),
    ).negate(),
    -DASH_SHARE,
  );
  const line = past(gap, -HALF_LINE).mul(dash);
  const edge = past(gap, -HALF_EDGE);
  const glow = smoothstep(GLOW_METERS, 0, beyond).mul(past(beyond, 0));
  const lit = mix(tone, paint("#ffffff"), line.mul(0.12));
  const object = new Mesh(
    new RingGeometry(LEASH_METERS - HALF_EDGE * 2, LEASH_METERS + GLOW_METERS, PIECES),
    createGlowPaint({
      colorNode: mix(mix(tone, paint("#0d1650"), edge), lit, line),
      opacityNode: glow.mul(0.55).max(edge.mul(0.7)).max(line).mul(open),
    }),
  );

  object.rotation.x = -Math.PI / 2;
  object.renderOrder = DRAW_ORDER.mark;

  return {
    object,
    show({ x, z }, watch, seconds) {
      object.position.set(x, MARK_HEIGHT, z);
      tone.value.copy(TONES[watch]);
      open.value = MathUtils.damp(open.value, 1, OPEN_PER_SECOND, seconds);
    },
  };
}
