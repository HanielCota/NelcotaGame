import { CHESTNUT_PHASES, floorHeightAt } from "@nelcota/game";
import { Color, Group, Mesh, PlaneGeometry, SphereGeometry } from "three";
import { positionGeometry, smoothstep, uniform } from "three/tsl";

import { DRAW_ORDER } from "../drawing/draw-order";
import { createGlowPaint } from "../drawing/paint/brush";
import { createOutlinePaint } from "../drawing/paint/outline";
import { createToonPaint } from "../drawing/paint/toon";
import { FACING_CAMERA } from "../view/camera";
import type { ChestnutStep } from "./passage-path";

/** One color for each big boss, the same ones of the panel of the goal. */
export const CHESTNUT_COLORS = ["#ffd23f", "#ff8a2b", "#9a8cff", "#3fe0d0", "#ff4b3a"] as const;

const METERS = 0.62;
const BEND = 0.16;
const TURNS_PER_SECOND = 0.22;

export function colorOfChestnut(index: number): string {
  return CHESTNUT_COLORS[index % CHESTNUT_PHASES.length] ?? CHESTNUT_COLORS[0];
}

/** Curved like a kidney, as every cashew nut. */
function createShape(): SphereGeometry {
  const shape = new SphereGeometry(METERS / 2, 24, 18).scale(0.58, 1, 0.5);
  const corners = shape.getAttribute("position");

  for (let index = 0; index < corners.count; index += 1) {
    const height = corners.getY(index) / (METERS / 2);

    // The bigger end is the one that held the fruit.
    corners.setX(index, corners.getX(index) * (1 + height * 0.18) + BEND * (0.35 - height ** 2));
  }

  shape.computeVertexNormals();

  return shape;
}

export interface Chestnut {
  readonly object: Group;
  /** Changes its color, for the one of another boss. */
  dye: (color: string) => void;
  /** Where it is, and how much it shines, from 0 to 1. Null hides it. */
  show: (step: ChestnutStep | null, light: number, time: number) => void;
}

/** What each big boss leaves: a nut that shines from the inside. */
export function createChestnut(color: string = CHESTNUT_COLORS[0]): Chestnut {
  const object = new Group();
  const tone = uniform(new Color(color));
  const light = uniform(0);
  const shape = createShape();
  const paint = createToonPaint({
    colorNode: tone.mul(0.8),
    emissiveNode: tone.mul(light).mul(0.55),
  });
  const nut = new Mesh(shape, paint);
  const line = new Mesh(shape, createOutlinePaint({ meters: 0.022 }));
  const reach = positionGeometry.xy.length();
  const halo = new Mesh(
    new PlaneGeometry(2, 2),
    createGlowPaint({
      colorNode: tone,
      opacityNode: smoothstep(1, 0, reach).pow(2.2).mul(0.75).mul(light),
    }),
  );

  line.renderOrder = DRAW_ORDER.outline;
  halo.renderOrder = DRAW_ORDER.effect;
  halo.quaternion.copy(FACING_CAMERA);
  nut.add(line);
  object.add(nut, halo);
  object.visible = false;

  return {
    object,
    dye(next) {
      tone.value.set(next);
    },
    show(step, share, time) {
      object.visible = step !== null && step.size > 0.01;

      if (step === null) {
        return;
      }

      const { x, z, height, size } = step;

      light.value = share;
      object.position.set(x, floorHeightAt(step) + height, z);
      object.scale.setScalar(size);
      nut.rotation.set(0.35, time * TURNS_PER_SECOND * Math.PI * 2, 0.3);
      halo.scale.setScalar(1.15 + Math.sin(time * 4) * 0.12);
    },
  };
}
