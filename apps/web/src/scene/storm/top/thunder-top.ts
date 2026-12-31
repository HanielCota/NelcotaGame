import {
  BufferGeometry,
  Color,
  DoubleSide,
  Float32BufferAttribute,
  Group,
  Matrix4,
  Mesh,
  PlaneGeometry,
  SphereGeometry,
} from "three";
import { atan, mix, positionGeometry, smoothstep, uniform, vec2 } from "three/tsl";
import { MeshBasicNodeMaterial } from "three/webgpu";

import { DRAW_ORDER } from "../../drawing/draw-order";
import { createInstances } from "../../drawing/instances";
import { brushNoise, createGlowPaint, onCircle, past } from "../../drawing/paint/brush";
import { createOutlines, THIN_OUTLINE } from "../../drawing/paint/outline";
import { paint } from "../../drawing/paint/paint";
import { FACING_CAMERA } from "../../view/camera";
import { STORM } from "../storm-paint";

const BLADES = 7;
const PIECES = 12;
const TURNS_PER_SECOND = 3.4;

/** From the ring at the top to the point at the bottom, as a spinning top: height and radius. */
function outlineOf(share: number): { high: number; far: number } {
  const swell = Math.sin(Math.PI * share ** 0.62);

  return { high: 0.7 - share * 2.05, far: 0.04 + swell * 0.94 * (1 - share * 0.35) };
}

/** One curved blade of the cage, with its edge out. */
function createCageBlade(): BufferGeometry {
  const places: number[] = [];
  const colors: number[] = [];
  const corners: number[] = [];
  const [inner, edge] = [new Color(STORM.gold), new Color(STORM.white)];

  for (let piece = 0; piece <= PIECES; piece += 1) {
    const share = piece / PIECES;
    const { high, far } = outlineOf(share);
    const wide = Math.sin(Math.PI * share ** 0.8) * 0.5 + 0.02;
    const turn = share * 1.5;

    for (const [angle, reach, tone] of [
      [turn, far * 0.88, inner],
      [turn + wide, far, edge],
    ] as const) {
      places.push(Math.sin(angle) * reach, high, Math.cos(angle) * reach);
      colors.push(tone.r, tone.g, tone.b);
    }

    if (piece < PIECES) {
      const at = piece * 2;

      corners.push(at, at + 1, at + 2, at + 1, at + 3, at + 2);
    }
  }

  const blade = new BufferGeometry()
    .setAttribute("position", new Float32BufferAttribute(places, 3))
    .setAttribute("color", new Float32BufferAttribute(colors, 3))
    .setIndex(corners);

  blade.computeVertexNormals();

  return blade;
}

export interface ThunderTop {
  readonly object: Group;
  /** How big it is, in meters, and from 0 to 1 how much energy it has. */
  readonly show: (size: number, energy: number, seconds: number) => void;
}

/** A red heart in a cage of golden blades, which ends in a point and turns as a top of a child. */
export function createThunderTop(): ThunderTop {
  const age = uniform(0);
  const force = uniform(0);
  const spot = positionGeometry.xy;
  const far = spot.length();
  const torn = brushNoise(
    onCircle(atan(spot.x, spot.y))
      .mul(4)
      .add(vec2(age.mul(6), far.mul(3))),
  ).sub(0.5);
  const inside = mix(0.62, 0.95, force).sub(far).add(torn.mul(0.5));
  const glow = new Mesh(
    new PlaneGeometry(3.4, 3.4).applyQuaternion(FACING_CAMERA),
    createGlowPaint({
      colorNode: mix(paint(STORM.amber), paint(STORM.cream), past(inside, 0.22)),
      opacityNode: smoothstep(0, 0.9, inside).mul(0.5).add(past(inside, 0.3).mul(0.25)),
    }),
  );
  const heart = new SphereGeometry(0.4, 20, 14).scale(1, 1.2, 1);
  const light = new MeshBasicNodeMaterial({
    colorNode: mix(paint(STORM.red), paint(STORM.gold), smoothstep(0.1, 0.5, positionGeometry.y)),
  });
  const turns = Array.from({ length: BLADES }, (_, blade) =>
    new Matrix4().makeRotationY((blade / BLADES) * Math.PI * 2),
  );
  const cage = new Group().add(
    createInstances(
      {
        geometry: createCageBlade(),
        material: new MeshBasicNodeMaterial({ vertexColors: true, side: DoubleSide }),
      },
      turns,
    ),
  );
  const object = new Group().add(
    glow,
    createOutlines(heart, [new Matrix4()], THIN_OUTLINE),
    new Mesh(heart, light),
    cage,
  );

  cage.add(createOutlines(createCageBlade(), turns, THIN_OUTLINE));
  glow.renderOrder = DRAW_ORDER.effect;

  return {
    object,
    show(size, energy, seconds) {
      age.value += seconds;
      force.value = energy;
      cage.rotation.y -= seconds * TURNS_PER_SECOND * Math.PI * 2 * (1 + energy);
      object.scale.setScalar(Math.max(size, 0.0001));
      object.visible = size > 0.01;
    },
  };
}
