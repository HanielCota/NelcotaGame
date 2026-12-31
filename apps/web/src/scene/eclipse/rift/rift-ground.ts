import { UMBRAL_RIFT } from "@nelcota/game";
import { atan, float, fract, mix, smoothstep, step } from "three/tsl";
import type { Node, UniformNode } from "three/webgpu";

import { brushNoise, createGlowPaint, past, ring } from "../../drawing/paint/brush";
import { paint } from "../../drawing/paint/paint";
import {
  aroundMiddle,
  type Coat,
  drawArms,
  drawPulledSpecks,
  ECLIPSE,
  paintOver,
  pastArm,
} from "../eclipse-paint";
import { createGroundDisc, discSpot, type GroundDisc } from "../ground-disc";

/** The cracks and the wave go past the border of what it hurts. */
const PAST_THE_REACH = 1.35;

/** The flat black heart, in shares of the reach. */
const CORE = 0.2;

const CRACKS = 11;

export interface RiftLook {
  age: UniformNode<"float", number>;
  /** From 0, closed, to 1. */
  size: UniformNode<"float", number>;
  /** The age of the last beat, from 0 to 1. */
  pulse: UniformNode<"float", number>;
  /** How far the wave of the end is, from 0 to 1. */
  wave: UniformNode<"float", number>;
}

const spot = discSpot.mul(PAST_THE_REACH);
const reach = spot.length();

/** Broken lines that open the ground from the border to outside. */
function drawCracks(far: Node<"float">): Node<"float"> {
  const angle = atan(spot.x, spot.y).div(Math.PI * 2);
  const bent = brushNoise(spot.mul(3.2)).sub(0.5).mul(0.9);
  const line = fract(angle.mul(CRACKS).add(bent)).sub(0.5).abs();
  const long = brushNoise(aroundMiddle(spot, 3)).mul(0.42).add(0.88);
  const thin = smoothstep(0.7, long, far).oneMinus().mul(0.085);

  return past(thin.sub(line), 0).mul(step(0.6, far)).mul(step(far, long));
}

/** The layers of violet that turn around the heart, the closer the faster. */
function paintLayers({ age, pulse }: RiftLook, far: Node<"float">): Coat {
  const torn = brushNoise(aroundMiddle(spot, 2.2)).sub(0.5).mul(0.16);
  const border = far.add(torn);
  const dark = {
    color: mix(paint(ECLIPSE.black), paint(ECLIPSE.ink), smoothstep(0.3, 0.9, far)),
    opacity: smoothstep(1.02, 0.72, border).mul(0.97),
  };
  const slow = drawArms(spot, { arms: 3, twist: 1.25, turned: age.mul(1.5) });
  const fast = drawArms(spot, { arms: 5, twist: 0.9, turned: age.mul(2.6) });
  const edge = smoothstep(1, 0.75, border);
  const wide = paintOver(dark, paint(ECLIPSE.deep), pastArm(slow, 0.45).mul(edge).mul(0.9));
  const violet = paintOver(wide, paint(ECLIPSE.violet), pastArm(slow, 0.7).mul(edge));
  const kick = pulse.oneMinus().pow(3).mul(0.1);
  const lines = pastArm(fast.add(kick), 0.9)
    .mul(edge)
    .mul(smoothstep(0.95, 0.35, far));

  return paintOver(violet, paint(ECLIPSE.pale), lines);
}

/** The flat drawing on the ground. Its thin circle is exactly the border of what it hurts. */
export function createRiftGround(look: RiftLook): GroundDisc {
  const { age, size, pulse, wave } = look;
  const far = reach.div(size.max(0.001));
  const isOpen = step(0.01, size);
  const layers = paintLayers(look, far);
  const cracked = paintOver(layers, paint(ECLIPSE.black), drawCracks(far).mul(0.85));
  const border = ring(far, float(0.985), float(0.012)).mul(0.75);
  // Each beat crosses it from the heart to the border.
  const beat = ring(far, pulse.sqrt().mul(0.98), pulse.oneMinus().mul(0.035).add(0.006)).mul(
    step(pulse, 0.98),
  );
  const specks = drawPulledSpecks(spot.div(size.max(0.001)), {
    ways: 17,
    size: 0.022,
    moved: age.mul(0.9),
  });
  const lit = paintOver(cracked, paint(ECLIPSE.light), border.max(beat).max(specks));
  const crown = smoothstep(CORE * 1.55, CORE, far);
  const shining = paintOver(lit, mix(paint(ECLIPSE.violet), paint(ECLIPSE.light), crown), crown);
  const heart = paintOver(shining, paint(ECLIPSE.black), past(float(CORE).sub(far), 0));
  const last = ring(reach, wave.sqrt().mul(1.2), wave.oneMinus().mul(0.06).add(0.012)).mul(
    step(0.001, wave),
  );
  const { color, opacity } = paintOver(
    { color: heart.color, opacity: heart.opacity.mul(isOpen) },
    paint(ECLIPSE.light),
    last.mul(wave.oneMinus().sqrt()),
  );

  return createGroundDisc(
    createGlowPaint({ colorNode: color, opacityNode: opacity }),
    UMBRAL_RIFT.reach * PAST_THE_REACH,
  );
}
