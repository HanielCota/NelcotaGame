import { atan, float, floor, fract, mix, smoothstep, step, vec2 } from "three/tsl";
import type { Node } from "three/webgpu";

import { onCircle, past } from "../drawing/paint/brush";

/** The same few colors in everything that the moon, the void and the eclipse do. */
export const ECLIPSE = {
  black: "#090510",
  ink: "#1c0c38",
  deep: "#4a1fa0",
  violet: "#7536d6",
  pale: "#b787f5",
  light: "#f8f3ff",
  silver: "#d8d3e2",
  /** Only in the fires of the abyss. */
  ember: "#ff7733",
} as const;

const FULL_TURN = Math.PI * 2;

/** More than 0 inside a star of four long points, which has this reach. */
export function drawFourStar(spot: Node<"vec2">, reach: number): Node<"float"> {
  const { x, y } = spot.abs().div(reach).max(0.0001).sqrt();

  return x.add(y).oneMinus();
}

/** More than 0 inside a diamond with these halves. */
export function drawDiamond(spot: Node<"vec2">, wide: number, tall: number): Node<"float"> {
  return spot.x.abs().div(wide).add(spot.y.abs().div(tall)).oneMinus();
}

/** A drawing under another one. */
export interface Coat {
  color: Node<"vec3">;
  opacity: Node<"float">;
}

/** Puts one more color over what is already there. */
export function paintOver(
  under: Coat,
  color: Node<"vec3">,
  opacity: Node<"float">,
): { color: Node<"vec3">; opacity: Node<"float"> } {
  const all = opacity.add(under.opacity.mul(opacity.oneMinus()));

  return { color: mix(under.color, color, opacity.div(all.max(0.0001))), opacity: all };
}

const SOFT = 0.06;

/** As "past", for a drawing around the middle: that one shows a line where the angle starts again. */
export function pastArm(arms: Node<"float">, limit: number): Node<"float"> {
  return smoothstep(limit - SOFT, limit + SOFT, arms);
}

/**
 * Curved arms that turn and go to the middle, as water in a drain. From 0, between two arms, to 1,
 * in the middle of one.
 */
export function drawArms(
  spot: Node<"vec2">,
  { arms, twist, turned }: { arms: number; twist: number; turned: Node<"float"> },
): Node<"float"> {
  const angle = atan(spot.x, spot.y).div(FULL_TURN);
  const far = spot.length().max(0.02).log().mul(twist);

  return fract(angle.mul(arms).add(far).add(turned)).sub(0.5).abs().mul(2);
}

/** Little lights that go to the middle, each one on its own way. */
export function drawPulledSpecks(
  spot: Node<"vec2">,
  { ways, size, moved }: { ways: number; size: number; moved: Node<"float"> },
): Node<"float"> {
  const angle = atan(spot.x, spot.y).div(FULL_TURN).add(0.5).mul(ways);
  const way = floor(angle);
  const far = spot.length();
  const place = fract(way.mul(0.618).sub(moved.mul(fract(way.mul(0.383)).mul(0.6).add(0.7))));
  const aside = fract(angle)
    .sub(0.5)
    .mul(far)
    .mul(FULL_TURN / ways);

  // Not "past": it would draw a line where one way ends and the next one starts.
  return smoothstep(size, size * 0.7, vec2(aside, far.sub(place)).length()).mul(step(0.12, place));
}

const GLYPHS = 4;

/** Small signs of our own around a circle: moons, dots and stars, one after the other. */
export function drawGlyphs(
  spot: Node<"vec2">,
  { count, radius, size }: { count: number; radius: number; size: number },
): Node<"float"> {
  const angle = atan(spot.x, spot.y).div(FULL_TURN).add(0.5).mul(count);
  const kind = floor(angle).mod(GLYPHS);
  const around = fract(angle)
    .sub(0.5)
    .mul((radius * FULL_TURN) / count);
  const place = vec2(around, spot.length().sub(radius));
  const dot = past(float(size * 0.36).sub(place.length()), 0);
  const moon = past(float(size).sub(place.length()), 0).mul(
    past(float(size * 0.86).sub(place.sub(vec2(size * 0.55, 0)).length()), 0).oneMinus(),
  );
  const star = past(drawFourStar(place, size * 1.35), 0);
  const isMoon = step(kind, 0.5);
  const isStar = step(1.5, kind).mul(step(kind, 2.5));

  return isMoon.mul(moon).add(isStar.mul(star)).add(isMoon.add(isStar).oneMinus().mul(dot));
}

/** To read a noise around the middle, which goes on to the inside. */
export function aroundMiddle(spot: Node<"vec2">, scale: number): Node<"vec2"> {
  return onCircle(atan(spot.x, spot.y)).mul(scale);
}
