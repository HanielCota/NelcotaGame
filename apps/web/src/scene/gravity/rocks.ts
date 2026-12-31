import {
  BufferAttribute,
  type BufferGeometry,
  IcosahedronGeometry,
  InstancedMesh,
  Vector3,
} from "three";
import {
  float,
  instanceIndex,
  mix,
  mx_noise_float,
  normalWorld,
  positionGeometry,
  step,
  vec3,
} from "three/tsl";
import { MeshBasicNodeMaterial } from "three/webgpu";

import { DRAW_ORDER } from "../drawing/draw-order";
import { past } from "../drawing/paint/brush";
import { paint } from "../drawing/paint/paint";
import { ECLIPSE } from "../eclipse/eclipse-paint";

/** The black stone that gravity breaks from the ground, with violet light in its cracks. */
const ROCK = { dark: "#241d33", plain: "#3d3352", lit: "#6d6088" } as const;

/** How many cracks there are, and how wide each one is. */
const CRACK = { scale: 1.9, width: 0.055, glow: 0.12 } as const;

/** A stone with a radius of about 1, longer than wide, whose corners never make a ball. */
export function createRockShape(): BufferGeometry {
  const shape = new IcosahedronGeometry(1, 1);
  const places = shape.getAttribute("position");
  const corner = new Vector3();
  const moved = new Float32Array(places.count * 3);

  for (let index = 0; index < places.count; index += 1) {
    corner.fromBufferAttribute(places, index);

    // It depends only on the place, so the triangles that share a corner stay together.
    const grown = 0.86 + 0.2 * Math.sin(corner.x * 5.3 + corner.y * 3.1) * Math.cos(corner.z * 4.7);

    corner.multiplyScalar(grown);
    corner.set(corner.x * 0.82, corner.y * 1.12, corner.z * 0.9).toArray(moved, index * 3);
  }

  shape.setAttribute("position", new BufferAttribute(moved, 3));
  shape.computeVertexNormals();

  return shape;
}

/** It shines by itself, because these stones also float in the night of the great skill. */
export function createRockPaint(): MeshBasicNodeMaterial {
  const lit = normalWorld.dot(vec3(-0.4, 0.75, 0.5).normalize());
  const stone = mix(
    mix(paint(ROCK.dark), paint(ROCK.plain), step(-0.05, lit)),
    paint(ROCK.lit),
    step(0.62, lit),
  );
  const place = positionGeometry.mul(CRACK.scale).add(float(instanceIndex).mul(3.7));
  const vein = mx_noise_float(place).abs();
  const glow = past(float(CRACK.glow).sub(vein), 0);
  const heart = past(float(CRACK.width).sub(vein), 0);

  return new MeshBasicNodeMaterial({
    transparent: true, // only to be drawn after the night
    colorNode: mix(mix(stone, paint(ECLIPSE.violet), glow), paint("#d9b8ff"), heart),
  });
}

/** Stones without weight. Who asks for them puts each one in its place. */
export function createRocks(count: number): InstancedMesh {
  const rocks = new InstancedMesh(createRockShape(), createRockPaint(), count);

  rocks.renderOrder = DRAW_ORDER.effect;
  rocks.frustumCulled = false;

  return rocks;
}
