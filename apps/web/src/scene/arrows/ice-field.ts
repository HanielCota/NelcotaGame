import { smoothstep as stepOf } from "@nelcota/game";
import {
  atan,
  float,
  hash,
  instanceIndex,
  mix,
  normalGeometry,
  positionGeometry,
  smoothstep,
  step,
  uniform,
  vec3,
} from "three/tsl";
import {
  ConeGeometry,
  Group,
  InstancedMesh,
  Mesh,
  type Object3D,
  PlaneGeometry,
  type UniformNode,
} from "three/webgpu";

import { DRAW_ORDER } from "../drawing/draw-order";
import { brushNoise, createGlowPaint, onCircle, past, ring } from "../drawing/paint/brush";
import { paint } from "../drawing/paint/paint";
import { createFlatPaint } from "../drawing/paint/toon";

const FULL_TURN = Math.PI * 2;
const CRYSTALS_PER_METER = 9; // of the radius
const GROUND_HEIGHT = 0.08;

/** The ice comes out of the ground at once, and goes back little by little. */
const GROW_SECONDS = 0.14;
const MELT_SECONDS = 0.4;
const WAVE_SECONDS = 0.45;

/** Ice on a place, at the moment of the picture. */
export interface ShownIce {
  /** Since the ice appeared. Less than 0 is before it. */
  seconds: number;
  /** How long it lasts. */
  lasts: number;
}

export interface IceField {
  object: Object3D;
  show: (ice: ShownIce) => void;
}

interface Life {
  age: UniformNode<"float", number>;
  /** From 0 to 1 when it appears, and back to 0 at the end. */
  grown: UniformNode<"float", number>;
}

/** Each crystal has its own place, size and lean, always the same for the same number. */
function createCrystals(reach: number, { grown }: Life): InstancedMesh {
  const chance = (key: number): ReturnType<typeof hash> => hash(float(instanceIndex).add(key));
  const angle = chance(13).mul(FULL_TURN);
  const away = chance(29)
    .sqrt()
    .mul(reach * 0.95);
  const size = mix(0.45, 1, chance(47)).mul(grown);
  const height = positionGeometry.y;

  // They lean away from the middle, as if a blow had thrown them.
  const lean = height.mul(mix(0.1, 0.4, chance(61)));
  const shape = new ConeGeometry(0.13, 0.75, 5).translate(0, 0.375, 0).toNonIndexed();

  shape.computeVertexNormals();

  const facet = step(0.1, normalGeometry.x.add(normalGeometry.z.mul(0.4)));
  const crystals = new InstancedMesh(
    shape,
    createFlatPaint({
      positionNode: vec3(positionGeometry.x, height, positionGeometry.z)
        .mul(size)
        .add(
          vec3(
            angle.sin().mul(away.add(lean.mul(size))),
            0,
            angle.cos().mul(away.add(lean.mul(size))),
          ),
        ),
      colorNode: mix(paint("#58b9f4"), paint("#dcf6ff"), facet.mul(0.7).add(height.mul(0.4))),
    }),
    Math.round(reach * CRYSTALS_PER_METER),
  );

  crystals.frustumCulled = false; // the paint decides where they are

  return crystals;
}

/** The frozen ground, with a light that runs to its border when the ice appears. */
function createFrost(reach: number, { age, grown }: Life): Mesh {
  const spot = positionGeometry.xy;
  const far = spot.length();
  const angle = atan(spot.x, spot.y);
  const torn = brushNoise(onCircle(angle).mul(3)).mul(0.22);
  const inside = past(float(1.02).sub(torn).sub(far), 0);
  const cracks = past(brushNoise(spot.mul(reach * 1.6)), 0.62);
  const wave = ring(far, age.div(WAVE_SECONDS).min(1), float(0.05)).mul(
    smoothstep(WAVE_SECONDS, WAVE_SECONDS * 1.4, age).oneMinus(),
  );
  const frost = new Mesh(
    new PlaneGeometry(2, 2),
    createGlowPaint({
      colorNode: mix(paint("#6cc6fb"), paint("#eefbff"), cracks.max(wave)),
      opacityNode: inside
        .mul(mix(0.7, 0.86, cracks))
        .max(wave.mul(0.9))
        .mul(grown),
    }),
  );

  frost.rotation.x = -Math.PI / 2;
  frost.position.y = GROUND_HEIGHT;
  frost.scale.setScalar(reach);
  frost.renderOrder = DRAW_ORDER.mark;

  return frost;
}

/** The ground around it turns into ice, and crystals come out. Who uses it puts it in its place. */
export function createIceField(reach: number): IceField {
  const object = new Group();
  const life: Life = { age: uniform(0), grown: uniform(0) };

  object.add(createFrost(reach, life), createCrystals(reach, life));

  return {
    object,
    show({ seconds, lasts }) {
      object.visible = seconds >= 0 && seconds < lasts;
      life.age.value = seconds;
      life.grown.value =
        stepOf(seconds, 0, GROW_SECONDS) * (1 - stepOf(seconds, lasts - MELT_SECONDS, lasts));
    },
  };
}
