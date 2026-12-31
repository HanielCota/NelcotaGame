import { ARCANE_MIRROR, floorHeightAt, smoothstep as stepOf, STEP_SECONDS } from "@nelcota/game";
import { Group, IcosahedronGeometry, InstancedMesh, Mesh, Object3D, SphereGeometry } from "three";
import {
  float,
  mix,
  mx_noise_float,
  normalView,
  positionGeometry,
  positionViewDirection,
  smoothstep,
  uniform,
  vec3,
} from "three/tsl";
import { MeshBasicNodeMaterial, type UniformNode } from "three/webgpu";

import { DRAW_ORDER } from "../drawing/draw-order";
import { createGlowPaint, past } from "../drawing/paint/brush";
import { paint } from "../drawing/paint/paint";
import { ECLIPSE } from "../eclipse/eclipse-paint";
import type { StrikeEffect } from "../strikes/strike-effect";

const RADIUS = 1.75;
const MIDDLE_HEIGHT = 1;
const OPENS_SECONDS = 0.16;

/** It blinks before it is gone. */
const WARNS_SECONDS = 0.7;

/** What it caught goes around inside it. */
const ORBIT_METERS = 1.42;
const SHOT_SIZE = 0.13;
const FLASH_FADES_PER_SECOND = 4;

function createDome(age: UniformNode<"float", number>, shine: UniformNode<"float", number>): Mesh {
  const edge = normalView.dot(positionViewDirection).abs().oneMinus();
  const flow = mx_noise_float(positionGeometry.mul(2.6).add(vec3(0, age.mul(0.5), age.mul(0.3))));
  // Two families of thin lines, as the threads of water inside a drain.
  const threads = past(float(0.045).sub(flow.abs()), 0);
  const thin = past(float(0.02).sub(flow.sub(0.3).abs()), 0);
  const rim = smoothstep(0.62, 1, edge);
  const light = threads.mul(0.55).add(thin.mul(0.4)).add(past(edge, 0.9));
  const object = new Mesh(
    new SphereGeometry(1, 40, 24),
    createGlowPaint({
      colorNode: mix(
        mix(paint(ECLIPSE.deep), paint(ECLIPSE.pale), rim.max(shine)),
        paint(ECLIPSE.light),
        light.clamp(0, 1).max(shine.mul(0.4)),
      ),
      opacityNode: rim.mul(0.7).add(light.mul(0.5)).add(0.13).add(shine.mul(0.25)).clamp(0, 0.95),
    }),
  );

  object.renderOrder = DRAW_ORDER.effect;
  object.frustumCulled = false;

  return object;
}

/** The barrier around him, and everything that it caught until he gives it back. */
export function createMirrorDome(): StrikeEffect {
  const age = uniform(0);
  const shine = uniform(0);
  const dome = createDome(age, shine);
  const shots = new InstancedMesh(
    new IcosahedronGeometry(1, 0),
    new MeshBasicNodeMaterial({ transparent: true, colorNode: paint(ECLIPSE.light) }),
    ARCANE_MIRROR.most,
  );
  const object = new Group().add(dome, shots);
  const each = new Object3D();
  let known = 0;

  shots.renderOrder = DRAW_ORDER.front;
  shots.frustumCulled = false;

  return {
    object,
    show({ x, z, mirror }, seconds) {
      object.visible = mirror !== undefined && mirror !== null;

      if (mirror === undefined || mirror === null) {
        known = 0;

        return;
      }

      const left = mirror.steps * STEP_SECONDS;
      const caught = mirror.caught.length;
      const opened = stepOf(ARCANE_MIRROR.lastsFor - left, 0, OPENS_SECONDS);
      const blink = left < WARNS_SECONDS ? 0.96 + 0.04 * Math.sin(left * 34) : 1;

      age.value += seconds;
      shine.value =
        caught > known ? 1 : Math.max(shine.value - seconds * FLASH_FADES_PER_SECOND, 0);
      known = caught;
      object.position.set(x, floorHeightAt({ x, z }) + MIDDLE_HEIGHT, z);
      dome.scale.setScalar(Math.max(RADIUS * opened * blink, 0.001));
      shots.count = caught;

      for (let index = 0; index < caught; index += 1) {
        const angle = age.value * 3.4 + (index / caught) * Math.PI * 2;

        each.position.set(
          Math.sin(angle) * ORBIT_METERS,
          Math.sin(angle * 2 + index) * 0.3,
          Math.cos(angle) * ORBIT_METERS,
        );
        each.rotation.set(angle * 2, angle, 0);
        each.scale.setScalar(SHOT_SIZE);
        each.updateMatrix();
        shots.setMatrixAt(index, each.matrix);
      }

      shots.instanceMatrix.needsUpdate = true;
    },
  };
}
