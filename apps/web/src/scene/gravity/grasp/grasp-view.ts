import { floorHeightAt, type Grasp, smoothstep as stepOf, THROWABLES } from "@nelcota/game";
import { Group, type InstancedMesh, Mesh, Object3D, PlaneGeometry } from "three";
import { mix, positionGeometry, smoothstep, uniform } from "three/tsl";
import type { UniformNode } from "three/webgpu";

import { DRAW_ORDER } from "../../drawing/draw-order";
import { createGlowPaint } from "../../drawing/paint/brush";
import { paint } from "../../drawing/paint/paint";
import {
  drawArms,
  drawPulledSpecks,
  ECLIPSE,
  paintOver,
  pastArm,
} from "../../eclipse/eclipse-paint";
import { FACING_CAMERA } from "../../view/camera";
import { createRocks } from "../rocks";
import { createHeldThingsMaker } from "./held-things";

export type ShownGrasp = Grasp & { seconds: number };

export interface GraspView {
  object: Group;
  /** The size is how many times bigger than a common enemy it is. */
  show: (grasp: ShownGrasp & { size: number }) => void;
}

/** From the place where a common one stands to its middle. */
export const HELD_MIDDLE_METERS = 0.55;

const AURA_METERS = 1.35;
const OPENS_SECONDS = 0.25;

const ROCKS = 7;
const ORBIT_METERS = 1.05;
const ROCK_SIZE = 0.1;
const TURNS_PER_SECOND = 0.45;

/** Curved arms of light that go to the middle of what floats. */
function createAura(age: UniformNode<"float", number>): Mesh {
  const spot = positionGeometry.xy;
  const far = spot.length();
  const arms = pastArm(drawArms(spot, { arms: 4, twist: 1.2, turned: age.mul(0.9) }), 0.76)
    .mul(smoothstep(1, 0.6, far))
    .mul(smoothstep(0.3, 0.5, far));
  const specks = drawPulledSpecks(spot, { ways: 12, size: 0.022, moved: age.mul(0.9) });
  const shade = {
    color: mix(paint(ECLIPSE.deep), paint(ECLIPSE.ink), smoothstep(0.2, 0.7, far)),
    opacity: smoothstep(0.95, 0.25, far).mul(0.55),
  };
  const lit = paintOver(shade, paint(ECLIPSE.pale), arms);
  const { color, opacity } = paintOver(lit, paint(ECLIPSE.light), specks);
  const aura = new Mesh(
    new PlaneGeometry(2, 2),
    createGlowPaint({ colorNode: color, opacityNode: opacity }),
  );

  aura.quaternion.copy(FACING_CAMERA);
  aura.renderOrder = DRAW_ORDER.mark;
  aura.frustumCulled = false;

  return aura;
}

function turnRocks(rocks: InstancedMesh, each: Object3D, seconds: number, opened: number): void {
  for (let index = 0; index < ROCKS; index += 1) {
    const chance = (index * 0.618) % 1;
    const angle = seconds * TURNS_PER_SECOND * Math.PI * 2 + (index / ROCKS) * Math.PI * 2;
    const away = ORBIT_METERS * (0.8 + chance * 0.4) * opened;

    each.position.set(
      Math.sin(angle) * away,
      Math.sin(angle * 2 + index) * 0.22 + (chance - 0.5) * 0.5,
      Math.cos(angle) * away,
    );
    each.rotation.set(seconds * 2 + index, seconds + index * 2, index);
    each.scale.setScalar(ROCK_SIZE * (0.6 + chance) * opened + 0.0001);
    each.updateMatrix();
    rocks.setMatrixAt(index, each.matrix);
  }

  rocks.instanceMatrix.needsUpdate = true;
}

/** Prepares what every levitation shares: the light around who floats, or the thing itself. */
export function createGraspViewMaker(): () => GraspView {
  const createThings = createHeldThingsMaker();

  return () => {
    const age = uniform(0);
    const aura = createAura(age);
    const rocks = createRocks(ROCKS);
    const things = createThings();
    const object = new Group().add(aura, rocks, ...Object.values(things));
    const each = new Object3D();

    return {
      object,
      show({ x, z, height, thing, seconds, size }) {
        const opened = stepOf(seconds, 0, OPENS_SECONDS);

        age.value = seconds;
        object.position.set(x, floorHeightAt({ x, z }) + height + HELD_MIDDLE_METERS * size, z);
        object.scale.setScalar(size);
        aura.scale.setScalar(Math.max(AURA_METERS * opened, 0.001));
        turnRocks(rocks, each, seconds, opened);

        for (const kind of THROWABLES) {
          things[kind].visible = kind === thing;
          things[kind].rotation.set(seconds * 0.9, seconds * 1.3, 0);
          things[kind].scale.setScalar(Math.max(opened, 0.001));
        }
      },
    };
  };
}
