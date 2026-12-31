import type { Color } from "three";
import { atan, fract, mix, smoothstep, step, vec2 } from "three/tsl";
import type { Node, UniformNode } from "three/webgpu";

import { brushNoise, createGlowPaint, past } from "../../drawing/paint/brush";
import { paint } from "../../drawing/paint/paint";
import { drawSealStar } from "../seal-star";

const FULL_TURN = Math.PI * 2;
const HAIRS_PER_METER = 1.5;

/** The line gets thinner and thicker, like one stroke of a brush. In meters. */
const THINNEST_LINE = 0.03;
const THICKEST_LINE = 0.075;

/** The dark air outside the line, in meters, so it is seen on any ground. */
export const SHADE_METERS = 0.16;

/** From the border to the clean middle, in meters, so a wide area is as light as a narrow one. */
const RIM_METERS = 0.4;

/** What is left of the area at its start, because what matters is where the skill goes. */
const START_STRENGTH = 0.22;

/** The line breaks in pieces of this size while the skill waits. */
const DASH_METERS = 0.62;
const ARROW_METERS = 1.5;
const WIND_ARMS = 3;
const STAR_SHRINK = 1.25;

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
  const share = smoothstep(0.05, 0.62, aside).oneMinus().mul(0.12);
  const turns = place.x.add(place.y.abs().mul(0.75)).div(ARROW_METERS).sub(clock.mul(1.2));
  const strength = smoothstep(0.4, length, place.x).mul(0.75).add(0.25);

  return stripe(turns, share)
    .mul(strength)
    .mul(smoothstep(0.2, 0.9, place.x));
}

/** Small arms that turn where the wind stops, as in the real one. */
function drawWind({ length, halfWidth, clock }: ReachLook, place: Node<"vec2">): Node<"float"> {
  const spot = vec2(place.x.sub(length), place.y);
  const reach = spot.length().div(halfWidth);
  const share = smoothstep(0.12, 0.5, reach)
    .mul(smoothstep(0.5, 0.86, reach).oneMinus())
    .mul(0.13);
  const turns = atan(spot.y, spot.x)
    .div(FULL_TURN)
    .mul(WIND_ARMS)
    .sub(reach.add(0.08).log().mul(0.66))
    .add(clock.mul(0.9));

  return stripe(turns, share);
}

/** The star of the seal that the sword of the sky opens when it is called, around its core. */
function drawStar({ halfWidth, clock }: ReachLook, place: Node<"vec2">): Node<"float"> {
  const angle = atan(place.y, place.x).add(clock.mul(0.35));

  return drawSealStar(place.length().div(halfWidth).mul(STAR_SHRINK), angle).mul(0.8);
}

/** Meters along the border, equal on both sides of the way. */
function alongBorder({ length, halfWidth }: ReachLook, place: Node<"vec2">): Node<"float"> {
  const nearest = place.x.clamp(0, length);
  const turn = atan(place.x.sub(nearest), place.y.abs());

  return nearest.sub(length.div(2)).add(turn.mul(halfWidth));
}

/** Color at the border and a clean middle, so the ground and who stands on it are still seen. */
export function createReachPaint(
  look: ReachLook,
  { place, positionNode }: { place: Node<"vec2">; positionNode: Node<"vec3"> },
): ReturnType<typeof createGlowPaint> {
  const { length, halfWidth, core, deep, light, ready, open, arrows, wind, star } = look;

  const hairs = brushNoise(place.mul(HAIRS_PER_METER));
  const away = vec2(place.x.sub(place.x.clamp(0, length)), place.y).length();
  const inside = halfWidth.sub(away);
  const body = past(inside, 0);
  const pieces = fract(alongBorder(look, place).div(DASH_METERS)).sub(0.5).abs();
  const line = body
    .mul(past(mix(THINNEST_LINE, THICKEST_LINE, hairs).sub(inside), 0))
    .mul(past(pieces.negate(), -0.3).max(ready));
  const shade = smoothstep(-SHADE_METERS, 0, inside).mul(body.oneMinus());
  const rim = smoothstep(0, RIM_METERS, inside.add(hairs.sub(0.5).mul(0.12)))
    .oneMinus()
    .pow(1.6);
  const heart = past(core.sub(away), 0).mul(step(0.01, core));
  const trail = smoothstep(halfWidth.negate(), length.mul(0.8), place.x);
  const strength = mix(START_STRENGTH, 1, trail).max(star); // the sword falls on one place
  const drawing = drawArrows(look, place)
    .mul(arrows)
    .max(drawWind(look, place).mul(wind))
    .max(drawStar(look, place).mul(star))
    .mul(mix(0.45, 1, ready));
  const bright = drawing.mul(body).max(line);
  const fill = mix(0.04, 0.5, rim)
    .max(heart.mul(0.24))
    .mul(mix(0.55, 1, ready));

  return createGlowPaint({
    positionNode,
    colorNode: mix(paint("#2b1a12"), mix(deep.rgb, light.rgb, bright), body),
    opacityNode: fill.mul(body).max(bright.mul(0.92)).max(shade.mul(0.3)).mul(strength).mul(open),
  });
}
