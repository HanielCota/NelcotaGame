import { InstancedMesh, OctahedronGeometry, PlaneGeometry } from "three";
import {
  cos,
  float,
  fract,
  hash,
  instanceIndex,
  mix,
  positionGeometry,
  rotate,
  sin,
  smoothstep,
  step,
  vec2,
  vec3,
} from "three/tsl";

import { DRAW_ORDER } from "../../drawing/draw-order";
import { createGlowPaint, past, ring } from "../../drawing/paint/brush";
import { paint } from "../../drawing/paint/paint";
import { ECLIPSE } from "../eclipse-paint";
import { type BeamLook, heightAt, widthAt } from "./beam-shape";

const CRYSTALS = 42;
const CRYSTAL_METERS_PER_SECOND = 24;

/** One for each blow of the beam. */
const WAVES = 2;

/** Pieces of crystal that the light takes with it, around its border. */
export function createBeamCrystals({ length, age }: BeamLook): InstancedMesh {
  const chance = hash(float(instanceIndex));
  const other = hash(float(instanceIndex).add(517));
  const speed = other.mul(0.6).add(0.7).mul(CRYSTAL_METERS_PER_SECOND);
  const ahead = fract(age.mul(speed).div(length).add(chance)).mul(length);
  const angle = other.mul(Math.PI * 2).add(ahead.mul(0.35));
  const away = widthAt(ahead).mul(chance.mul(0.5).add(0.72));
  const size = chance
    .mul(7.3)
    .fract()
    .mul(0.7)
    .add(0.5)
    .mul(smoothstep(0.3, 1.2, ahead));
  const turned = rotate(
    positionGeometry.mul(size),
    vec3(age.mul(9).add(chance.mul(6)), age.mul(6), other.mul(6)),
  );
  const crystals = new InstancedMesh(
    new OctahedronGeometry(0.11).scale(0.6, 0.6, 1.9),
    createGlowPaint({
      positionNode: turned.add(
        vec3(
          sin(angle).mul(away),
          cos(angle).mul(away).mul(0.6).add(0.15).add(heightAt(ahead)),
          ahead,
        ),
      ),
      colorNode: mix(paint(ECLIPSE.violet), paint(ECLIPSE.light), step(0.55, other)),
    }),
    CRYSTALS,
  );

  crystals.renderOrder = DRAW_ORDER.front;

  return crystals;
}

/** Circles that run along the light with each blow, as wide as it. */
export function createBeamWaves({ length, pulse }: BeamLook): InstancedMesh {
  const spot = positionGeometry.xy;
  const gone = pulse.oneMinus().mul(1.15).sub(float(instanceIndex).mul(0.16));
  const ahead = gone.clamp(0, 1).mul(length);
  const wide = widthAt(ahead).mul(1.12);
  const far = vec2(spot.x, spot.y).length();
  const line = ring(far, float(0.9), float(0.045)).max(
    smoothstep(0.55, 0.9, far)
      .mul(past(float(0.9).sub(far), 0))
      .mul(0.4),
  );
  const waves = new InstancedMesh(
    new PlaneGeometry(2, 2),
    createGlowPaint({
      positionNode: vec3(spot.x.mul(wide), spot.y.mul(wide).mul(0.62).add(heightAt(ahead)), ahead),
      colorNode: mix(paint(ECLIPSE.pale), paint(ECLIPSE.light), line),
      opacityNode: line.mul(step(0.01, gone)).mul(smoothstep(1, 0.7, gone)),
    }),
    WAVES,
  );

  waves.renderOrder = DRAW_ORDER.front;

  return waves;
}
