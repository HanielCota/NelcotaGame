import { LAVA_METEOR } from "@nelcota/game";
import { atan, float, fract, mix, select, smoothstep, step, vec4 } from "three/tsl";
import type { Node, UniformNode } from "three/webgpu";

import { brushNoise, createGlowPaint, past, ring } from "../../drawing/paint/brush";
import { paint } from "../../drawing/paint/paint";
import { paintOver } from "../../eclipse/eclipse-paint";
import { createGroundDisc, discSpot, type GroundDisc } from "../../eclipse/ground-disc";
import { LAVA } from "../bonfire-paint";

const FULL_TURN = Math.PI * 2;
const PAST_THE_REACH = 1.12;
const CORE = LAVA_METEOR.coreRadius / LAVA_METEOR.reach;

export interface LavaLife {
  /** From 0 to 1 while the mark is drawn on the ground. */
  open: UniformNode<"float", number>;
  /** From 0, called, to 1, on the ground. */
  fall: UniformNode<"float", number>;
  /** Seconds since it landed, and less than 0 before that. */
  age: UniformNode<"float", number>;
  /** From 1 to 0 while it turns to stone. */
  heat: UniformNode<"float", number>;
}

const spot = discSpot.mul(PAST_THE_REACH);
const reach = spot.length();
const angle = atan(spot.x, spot.y);

/** The shadow of the rock grows until it fills the place where it hurts the most. */
function paintWarning({ open, fall }: LavaLife): Node<"vec4"> {
  const turned = angle.add(fall.mul(1.2)).div(FULL_TURN);
  const ticks = step(0.45, fract(turned.mul(18)));
  // Points that look to the middle, from where the rock comes to where it ends.
  const points = past(
    fract(turned.mul(9))
      .sub(0.5)
      .abs()
      .mul(-1.6)
      .add(reach.sub(mix(1, 0.62, fall)).mul(2.6)),
    0,
  ).mul(step(reach, 0.93));
  const lines = ring(reach, float(0.975), float(0.022))
    .max(ring(reach, float(CORE), float(0.018)).mul(ticks))
    .max(ring(reach, mix(1, CORE, fall), float(0.016)));
  const shade = past(fall.mul(CORE).sub(reach), 0);
  const ground = {
    color: mix(paint(LAVA.stone), paint(LAVA.black), shade),
    opacity: step(reach, 0.975).mul(0.5).max(shade.mul(0.85)),
  };
  const pointed = paintOver(ground, paint(LAVA.orange), points.mul(0.7));
  const { color, opacity } = paintOver(pointed, paint(LAVA.yellow), lines);

  return vec4(color, opacity.mul(step(reach, open.mul(PAST_THE_REACH))));
}

/** Plates of dark stone that float on a light of their own, and turn cold at the end. */
function paintLava({ age, heat }: LavaLife): Node<"vec4"> {
  const slow = age.mul(0.16);
  const bend = brushNoise(spot.mul(2.2).add(slow)).sub(0.5);
  const flow = brushNoise(spot.mul(3.4).add(bend.mul(1.6)).sub(slow.mul(0.7)))
    .sub(0.5)
    .abs();
  // Wide rivers of light at the middle, and thin ones close to the border.
  const river = mix(0.11, 0.035, smoothstep(0.1, 1, reach)).mul(heat);
  const glow = past(river.sub(flow), 0);
  const hot = past(river.mul(0.45).sub(flow), 0);
  const drop = fract(age.div(LAVA_METEOR.secondsPerDrop));
  const wave = ring(reach, drop.sqrt(), drop.oneMinus().mul(0.03)).mul(heat);
  const edge = brushNoise(spot.mul(4)).sub(0.5).mul(0.07).add(1.0);
  const inside = past(edge.sub(reach), 0);
  const plates = mix(paint(LAVA.black), paint(LAVA.stone), past(brushNoise(spot.mul(5.5)), 0.5));
  const stone = { color: plates, opacity: inside.mul(heat.mul(0.55).add(0.4)) };
  const lit = paintOver(stone, paint(LAVA.orange), glow.max(wave.mul(0.6)).mul(inside));
  const bright = paintOver(lit, paint(LAVA.white), hot.mul(inside));
  const { color, opacity } = paintOver(
    bright,
    mix(paint(LAVA.stone), paint(LAVA.yellow), heat),
    ring(reach, float(0.985), float(0.018)),
  );

  return vec4(color, opacity.mul(smoothstep(0, 0.35, heat.add(0.02))));
}

/** The mark of a meteor that comes, and the lava that it leaves. */
export function createLavaGround(life: LavaLife): GroundDisc {
  const drawn = select(life.age.lessThan(0), paintWarning(life), paintLava(life)).toVar();

  return createGroundDisc(
    createGlowPaint({ colorNode: drawn.xyz, opacityNode: drawn.w }),
    LAVA_METEOR.reach * PAST_THE_REACH,
  );
}
