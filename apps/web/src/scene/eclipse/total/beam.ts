import { TOTAL_ECLIPSE } from "@nelcota/game";
import { CylinderGeometry, Group, InstancedMesh, Mesh, PlaneGeometry } from "three";
import {
  cos,
  float,
  instanceIndex,
  mix,
  positionGeometry,
  sin,
  smoothstep,
  uniform,
  uv,
  vec2,
  vec3,
} from "three/tsl";
import type { Node, UniformNode } from "three/webgpu";

import { DRAW_ORDER } from "../../drawing/draw-order";
import { brushNoise, createGlowPaint, past } from "../../drawing/paint/brush";
import { paint } from "../../drawing/paint/paint";
import { ECLIPSE } from "../eclipse-paint";
import type { EclipseMoment } from "./moments";
import { RINGS } from "./silver-rings";

const PIECES = 96;

/** How wide the light is from its middle, in meters: first a thread, and wider after each ring. */
const THREAD = 0.1;
const WIDTHS = [0.42, 0.82, TOTAL_ECLIPSE.halfWidth] as const;
const OPENS_METERS = 0.22;

/** The white middle is narrow, so who is inside the light is still seen. */
const CORE_METERS = 0.15;

const STRANDS = 3;
const TURNS_PER_METER = 1.15;

/** After the rings it comes down, or it would look far from the ground that it burns. */
const COMES_DOWN = { from: 2.3, to: 6.5, meters: 0.65 } as const;

interface BeamLook {
  /** Meters that the light has now. */
  length: UniformNode<"float", number>;
  pulse: UniformNode<"float", number>;
  age: UniformNode<"float", number>;
}

function widthAt(ahead: Node<"float">): Node<"float"> {
  let width: Node<"float"> = float(THREAD);
  let last = THREAD;

  for (const [index, { ahead: place }] of RINGS.entries()) {
    const next = WIDTHS[index] ?? last;

    width = width.add(smoothstep(place, place + OPENS_METERS, ahead).mul(next - last));
    last = next;
  }

  return width;
}

function heightAt(ahead: Node<"float">): Node<"float"> {
  return smoothstep(COMES_DOWN.from, COMES_DOWN.to, ahead).mul(-COMES_DOWN.meters);
}

/** The light as seen from above. Its lilac borders are exactly as wide as the blow. */
function createLight({ length, pulse, age }: BeamLook): Mesh {
  const along = positionGeometry.z; // from 0 to 1
  const ahead = along.mul(length);
  const width = widthAt(ahead);
  const aside = uv().x.sub(0.5).mul(2);
  const meters = aside.abs().mul(width);
  const flow = brushNoise(vec2(aside.mul(width).mul(2.2), ahead.mul(0.5).sub(age.mul(9))));
  const border = past(meters.sub(width).add(0.075), 0);
  const inner = smoothstep(width.mul(0.35), width, meters);
  const streaks = past(flow, 0.62).mul(0.3);
  const near = smoothstep(CORE_METERS, 0.5, meters).oneMinus();

  const light = new Mesh(
    new PlaneGeometry(1, 1, 1, PIECES).rotateX(-Math.PI / 2).translate(0, 0, 0.5),
    createGlowPaint({
      positionNode: vec3(aside.mul(width), heightAt(ahead), ahead),
      colorNode: mix(
        mix(paint(ECLIPSE.violet), paint(ECLIPSE.pale), border.max(near)),
        vec3(1),
        pulse.mul(0.25),
      ),
      opacityNode: border
        .mul(0.85)
        .max(inner.mul(0.34))
        .max(streaks)
        .max(near.mul(0.75))
        .add(pulse.mul(0.08))
        .min(0.95),
    }),
  );

  light.renderOrder = DRAW_ORDER.effect;

  return light;
}

/** The narrow heart of the light, round, so it looks like light and not like a carpet. */
function createCore({ length, pulse, age }: BeamLook): Mesh {
  const along = positionGeometry.z;
  const wave = sin(along.mul(length).mul(5).sub(age.mul(40))).mul(0.12);
  const thick = pulse.mul(0.35).add(wave).add(0.9);
  const core = new Mesh(
    new CylinderGeometry(CORE_METERS, CORE_METERS * 0.4, 1, 10, PIECES)
      .rotateX(Math.PI / 2)
      .translate(0, 0, 0.5),
    createGlowPaint({
      depthWrite: true,
      positionNode: vec3(
        positionGeometry.x.mul(thick),
        positionGeometry.y.mul(thick).add(heightAt(along.mul(length))),
        along.mul(length),
      ),
      colorNode: vec3(1),
    }),
  );

  core.renderOrder = DRAW_ORDER.front;

  return core;
}

/** Ribbons that turn around the light, from ring to ring. */
function createStrands({ length, age }: BeamLook): InstancedMesh {
  const place = uv();
  const ahead = place.x.mul(length);
  const angle = ahead
    .mul(TURNS_PER_METER)
    .add(float(instanceIndex).mul((Math.PI * 2) / STRANDS))
    .sub(age.mul(13));
  const radius = widthAt(ahead).mul(0.72);
  const aside = place.y.sub(0.5).mul(2);
  const strands = new InstancedMesh(
    new PlaneGeometry(1, 1, PIECES * 2, 1),
    createGlowPaint({
      positionNode: vec3(
        sin(angle).mul(radius),
        cos(angle).mul(radius).mul(0.6).add(heightAt(ahead)),
        ahead.add(aside.mul(0.075)),
      ),
      colorNode: mix(
        paint(ECLIPSE.violet),
        paint(ECLIPSE.light),
        past(float(0.5).sub(aside.abs()), 0),
      ),
      opacity: 0.8,
    }),
    STRANDS,
  );

  strands.renderOrder = DRAW_ORDER.effect;

  return strands;
}

export interface Beam {
  /** The black sun is at its origin and the danger is at +Z. */
  object: Group;
  /** How far the wall that stops it is, in meters. */
  show: (moment: EclipseMoment, meters: number) => void;
}

/** White and violet light that crosses the three rings, and gets wider in each one. */
export function createBeam(): Beam {
  const look: BeamLook = { length: uniform(1), pulse: uniform(0), age: uniform(0) };
  const parts = [createLight(look), createCore(look), createStrands(look)];

  for (const part of parts) {
    part.frustumCulled = false; // the paint decides how long it is
  }

  return {
    object: new Group().add(...parts),
    show({ seconds, beam, pulse }, meters) {
      for (const part of parts) {
        part.visible = beam > 0;
      }

      look.length.value = Math.max(meters * beam, 0.01);
      look.pulse.value = pulse;
      look.age.value = seconds;
    },
  };
}
