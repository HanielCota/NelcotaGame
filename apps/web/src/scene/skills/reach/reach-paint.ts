import type { Color } from "three";
import { atan, attribute, fract, mix, smoothstep, step, vec2 } from "three/tsl";
import type { Node, UniformNode } from "three/webgpu";

import { brushNoise, createGlowPaint, past } from "../../drawing/paint/brush";
import { paint } from "../../drawing/paint/paint";
import { drawSealStar } from "../seal-star";

const FULL_TURN = Math.PI * 2;
const HAIRS_PER_METER = 1.5;

/** The line gets thinner and thicker, like one stroke of a brush. In meters. */
const THINNEST_LINE = 0.045;
const THICKEST_LINE = 0.12;

/** The dark air outside the line, in meters, so it is seen on any ground. */
export const SHADE_METERS = 0.28;

/** From the border to the clean middle, as a share of the width. */
const RIM_SHARE = 0.62;

/** The line breaks in pieces of this size while the skill waits. */
const DASH_METERS = 0.62;
const ARROW_METERS = 1.25;
const WIND_ARMS = 3;

/** What the paint asks before each picture. */
export interface ReachLook {
  /** Meters of the way, without its round ends. */
  length: UniformNode<"float", number>;
  halfWidth: UniformNode<"float", number>;
  core: UniformNode<"float", number>;
  deep: UniformNode<"color", Color>;
  light: UniformNode<"color", Color>;
  /** 1 when the skill can be used now. */
  ready: UniformNode<"float", number>;
  /** From 0 to 1 while it appears. */
  open: UniformNode<"float", number>;
  /** 1 for the skill that has each drawing inside. */
  arrows: UniformNode<"float", number>;
  wind: UniformNode<"float", number>;
  star: UniformNode<"float", number>;
  clock: UniformNode<"float", number>;
}

/** 1 in a band of every turn. The band goes this share to each side, and may end in a point. */
function stripe(turns: Node<"float">, share: Node<"float">): Node<"float"> {
  return past(share.sub(fract(turns).sub(0.5).abs()), 0).mul(step(0.004, share));
}

/** Blades that fly to where the dash ends, stronger on the way. */
function drawArrows({ length, halfWidth, clock }: ReachLook, place: Node<"vec2">): Node<"float"> {
  const aside = place.y.abs().div(halfWidth);
  const share = smoothstep(0.1, 0.8, aside).oneMinus().mul(0.2);
  const turns = place.x.add(place.y.abs().mul(0.75)).div(ARROW_METERS).sub(clock.mul(1.2));
  const strength = smoothstep(0.4, length, place.x).mul(0.75).add(0.25);

  return stripe(turns, share)
    .mul(strength)
    .mul(smoothstep(0.2, 0.9, place.x));
}

/** Lines of air along the way, and the arms that turn where the wind stops, as in the real one. */
function drawWind({ length, halfWidth, clock }: ReachLook, place: Node<"vec2">): Node<"float"> {
  const spot = vec2(place.x.sub(length), place.y);
  const reach = spot.length().div(halfWidth);
  const share = smoothstep(0.12, 0.55, reach)
    .mul(smoothstep(0.55, 0.88, reach).oneMinus())
    .mul(0.2);
  const turns = atan(spot.y, spot.x)
    .div(FULL_TURN)
    .mul(WIND_ARMS)
    .sub(reach.add(0.08).log().mul(0.66))
    .add(clock.mul(0.9));
  const air = brushNoise(vec2(place.x.mul(0.42).sub(clock.mul(0.9)), place.y.mul(2.6)));
  const lines = past(air, 0.66)
    .mul(smoothstep(0.92, 1.15, reach))
    .mul(smoothstep(0.6, 0.85, place.y.abs().div(halfWidth)).oneMinus())
    .mul(smoothstep(-0.6, 0.8, place.x));

  return stripe(turns, share).max(lines.mul(0.6));
}

/** The star of the seal that the sword of the sky opens when it is called. */
function drawStar({ halfWidth, clock }: ReachLook, place: Node<"vec2">): Node<"float"> {
  const angle = atan(place.y, place.x).add(clock.mul(0.35));
  const reach = place.length().div(halfWidth);
  const ticks = past(reach, 0.85)
    .mul(past(reach.negate(), -0.89))
    .mul(step(0.5, fract(angle.mul(16 / FULL_TURN))));

  return drawSealStar(reach, angle).max(ticks.mul(0.8));
}

/** Meters along the border, equal on both sides of the way. */
function alongBorder({ length, halfWidth }: ReachLook, place: Node<"vec2">): Node<"float"> {
  const nearest = place.x.clamp(0, length);
  const turn = atan(place.x.sub(nearest), place.y.abs());

  return nearest.sub(length.div(2)).add(turn.mul(halfWidth));
}

/** Color at the border and a clean middle, so the ground and who stands on it are still seen. */
export function createReachPaint(look: ReachLook): ReturnType<typeof createGlowPaint> {
  const { length, halfWidth, core, deep, light, ready, open, arrows, wind, star } = look;
  const place = attribute<"vec2">("place", "vec2");
  const hairs = brushNoise(place.mul(HAIRS_PER_METER));
  const away = vec2(place.x.sub(place.x.clamp(0, length)), place.y).length();
  const inside = halfWidth.sub(away);
  const body = past(inside, 0);
  const pieces = fract(alongBorder(look, place).div(DASH_METERS)).sub(0.5).abs();
  const line = body
    .mul(past(mix(THINNEST_LINE, THICKEST_LINE, hairs).sub(inside), 0))
    .mul(past(pieces.negate(), -0.3).max(ready));
  const shade = smoothstep(-SHADE_METERS, 0, inside).mul(body.oneMinus());
  const rim = smoothstep(0, RIM_SHARE, inside.div(halfWidth).add(hairs.sub(0.5).mul(0.12)))
    .oneMinus()
    .pow(1.6);
  const heart = past(core.sub(away), 0).mul(step(0.01, core));
  const heartLine = heart.mul(past(away.sub(core), -0.06));
  const drawing = drawArrows(look, place)
    .mul(arrows)
    .max(drawWind(look, place).mul(wind))
    .max(drawStar(look, place).mul(star))
    .mul(mix(0.45, 1, ready));
  const bright = drawing.mul(body).max(line).max(heartLine.mul(0.8));
  const fill = mix(0.1, 0.8, rim)
    .max(heart.mul(0.42))
    .mul(mix(0.55, 1, ready));

  return createGlowPaint({
    colorNode: mix(paint("#2b1a12"), mix(deep.rgb, light.rgb, bright), body),
    opacityNode: fill.mul(body).max(bright.mul(0.92)).max(shade.mul(0.4)).mul(open),
  });
}
