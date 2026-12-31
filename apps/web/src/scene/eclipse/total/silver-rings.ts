import { smoothstep, TOTAL_ECLIPSE } from "@nelcota/game";
import { Group, Mesh } from "three";
import { attribute, mix, normalWorld, step, uniform, vec3 } from "three/tsl";
import { MeshBasicNodeMaterial, type UniformNode } from "three/webgpu";

import { DRAW_ORDER } from "../../drawing/draw-order";
import { paint } from "../../drawing/paint/paint";
import { ECLIPSE } from "../eclipse-paint";
import type { EclipseMoment } from "./moments";
import { createRingShape } from "./ring-shape";

/** From the smallest to the biggest one, with its place after the black sun. In meters and seconds. */
export const RINGS = [
  { radius: 0.55, ahead: 0.6, alignsAt: 0.42 },
  { radius: 0.86, ahead: 1.25, alignsAt: 0.53 },
  { radius: 1.22, ahead: 2.1, alignsAt: 0.64 },
] as const;

const ALIGN_SECONDS = 0.12;
/** Each one collapses this long after the one farther than it. */
const COLLAPSE_SECONDS = 0.12;
const COLLAPSE_LATE = 0.07;

const TURNS_PER_SECOND = 0.35;

/** It shines more with each blow of the light that crosses it. */
function createSilver(light: UniformNode<"float", number>): MeshBasicNodeMaterial {
  const lit = normalWorld.dot(vec3(-0.4, 0.75, 0.5).normalize());
  const shade = mix(paint(ECLIPSE.deep), paint("#a9a6cf"), step(-0.35, lit));

  const silver = mix(
    mix(shade, paint(ECLIPSE.silver), step(0.1, lit)),
    paint(ECLIPSE.light),
    step(0.7, lit),
  );

  return new MeshBasicNodeMaterial({
    transparent: true, // only to be drawn after the night
    colorNode: mix(
      mix(silver, paint(ECLIPSE.light), light),
      mix(paint(ECLIPSE.violet), paint(ECLIPSE.pale), light.max(step(0.4, lit))),
      attribute<"float">("stone", "float"),
    ),
  });
}

export interface SilverRings {
  /** The black sun is at its origin and the danger is at +Z. */
  object: Group;
  show: (moment: EclipseMoment) => void;
}

/** Three rings of silver that line up with the hand, and the beam crosses them. */
export function createSilverRings(): SilverRings {
  const light = uniform(0);
  const silver = createSilver(light);
  const object = new Group();
  const rings = RINGS.map((look, index) => {
    const mesh = new Mesh(createRingShape(look.radius), silver);

    mesh.renderOrder = DRAW_ORDER.front;
    mesh.rotation.order = "YXZ";
    object.add(mesh);

    return { ...look, mesh, late: (RINGS.length - 1 - index) * COLLAPSE_LATE, side: index % 2 };
  });

  return {
    object,
    show({ seconds, pulse }) {
      light.value = pulse;

      for (const { mesh, ahead, alignsAt, late, side } of rings) {
        const closesAt = TOTAL_ECLIPSE.implodesAt + late;
        const aligned = smoothstep(seconds, alignsAt, alignsAt + ALIGN_SECONDS);
        const born = smoothstep(seconds, alignsAt - ALIGN_SECONDS, alignsAt);
        const left = 1 - smoothstep(seconds, closesAt, closesAt + COLLAPSE_SECONDS);
        const loose = (1 - aligned) * (side === 0 ? 1 : -1);
        // It jumps a little when it stops in its place, and with each blow of the beam.
        const jump = Math.sin(aligned * Math.PI) * 0.18 + pulse * 0.05;

        mesh.visible = born > 0 && left > 0;
        mesh.position.set(0, loose * 0.25, ahead * left);
        mesh.rotation.set(loose * 0.9, loose * 1.1, seconds * TURNS_PER_SECOND * Math.PI * 2);
        mesh.scale.setScalar(Math.max(born * left * (1 + jump), 0.001));
      }
    },
  };
}
