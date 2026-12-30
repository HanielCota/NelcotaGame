import { floorHeightAt, type GroundPoint, HEART } from "@nelcota/game";
import {
  type BufferGeometry,
  ExtrudeGeometry,
  Group,
  MathUtils,
  Matrix4,
  Mesh,
  PlaneGeometry,
  Shape,
} from "three";
import { mergeVertices } from "three/addons/utils/BufferGeometryUtils.js";
import { float, positionGeometry, smoothstep, uniform } from "three/tsl";

import { DRAW_ORDER } from "../drawing/draw-order";
import { createInstances } from "../drawing/instances";
import { createGlowPaint, ring } from "../drawing/paint/brush";
import { createOutlines } from "../drawing/paint/outline";
import { paint } from "../drawing/paint/paint";
import { createToonPaint } from "../drawing/paint/toon";

const RED = "#f0445a";
const LIGHT = "#ffd9b0";

/** Half of its width, in meters. It is bigger than a fruit, because the camera is far. */
const SIZE = 0.38;
const HEIGHT = 0.75;
const HOP_METERS = 1.1;

/** Leaned back, to show its face to the camera that looks from above. */
const LEAN = -0.5;
const MARK_HEIGHT = 0.12;

/** It gets small and big again to tell that it is almost gone. */
const LAST_SECONDS = 4;
const HERE = [new Matrix4()];

/** A heart of the match, at the moment of the picture. */
export interface ShownHeart extends GroundPoint {
  id: string;
  /** Seconds since the enemy left it. */
  seconds: number;
}

export interface HeartView {
  object: Group;
  show: (heart: ShownHeart) => void;
}

function createHeartShape(): BufferGeometry {
  const outline = new Shape()
    .moveTo(0, -0.95)
    .bezierCurveTo(-0.35, -0.55, -1, -0.2, -1, 0.35)
    .bezierCurveTo(-1, 0.95, -0.25, 1.05, 0, 0.5)
    .bezierCurveTo(0.25, 1.05, 1, 0.95, 1, 0.35)
    .bezierCurveTo(1, -0.2, 0.35, -0.55, 0, -0.95);
  const shape = new ExtrudeGeometry(outline, {
    depth: 0.2,
    bevelThickness: 0.24,
    bevelSize: 0.16,
    bevelOffset: -0.16,
    bevelSegments: 5,
    curveSegments: 10,
  });

  // Its triangles are apart, and the line around it would open between them.
  shape.deleteAttribute("normal").deleteAttribute("uv");

  const whole = mergeVertices(shape);

  whole.computeVertexNormals();

  return whole.center().scale(SIZE, SIZE, SIZE);
}

/** From 0 to 1: how much of its size it has. */
function sizeAt(seconds: number): number {
  const left = HEART.seconds - seconds;
  const born = MathUtils.smoothstep(seconds, 0, HEART.hopSeconds);
  const warning = left < LAST_SECONDS ? 0.8 + 0.2 * Math.cos(left * Math.PI * 3) : 1;

  return born * warning * MathUtils.smoothstep(left, 0, 0.3);
}

/** Prepares the shape and the paint once, for every heart on the ground. */
export function createHeartMaker(): () => HeartView {
  const geometry = createHeartShape();
  const material = createToonPaint({ color: RED });
  const markShape = new PlaneGeometry(2, 2).rotateX(-Math.PI / 2);
  const reach = positionGeometry.xz.length();

  return () => {
    const object = new Group();
    const heart = new Group();
    const wave = uniform(0);
    const line = ring(reach, wave.mul(0.7).add(0.25), wave.oneMinus().mul(0.05));
    const glow = smoothstep(0, 0.8, reach).oneMinus().mul(0.45);
    const mark = new Mesh(
      markShape,
      createGlowPaint({ colorNode: paint(LIGHT), opacityNode: float(line).max(glow) }),
    );

    mark.position.y = MARK_HEIGHT;
    mark.renderOrder = DRAW_ORDER.mark;
    heart.rotation.x = LEAN;
    heart.add(createOutlines(geometry, HERE), createInstances({ geometry, material }, HERE));
    object.add(heart, mark);

    return {
      object,
      show({ x, z, seconds }) {
        const hop = MathUtils.clamp(seconds / HEART.hopSeconds, 0, 1);
        const size = Math.max(sizeAt(seconds), 0.001);

        object.position.set(x, floorHeightAt({ x, z }), z);
        heart.position.y =
          HEIGHT + Math.sin(hop * Math.PI) * HOP_METERS + Math.sin(seconds * 2.6) * 0.08;
        heart.rotation.y = Math.sin(seconds * 1.7) * 0.45;
        heart.scale.setScalar(size);
        mark.scale.setScalar(size);
        wave.value = (seconds * 0.8) % 1;
      },
    };
  };
}
