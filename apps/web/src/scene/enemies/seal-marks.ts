import { floorHeightAt, MOON_SEAL, type Seal, STEP_SECONDS } from "@nelcota/game";
import {
  type BufferGeometry,
  CircleGeometry,
  Group,
  Path,
  Quaternion,
  Shape,
  ShapeGeometry,
  Vector3,
} from "three";

import { FACING_CAMERA } from "../view/camera";
import { sizeOf } from "./enemy-looks";
import { Marks, MOST_MARKED } from "./marks";
import type { ShownEnemy } from "./stance";

/** Half of the height and half of the width of the diamond, in meters. */
const TALL = 0.36;
const WIDE = 0.25;
const LINE_SHARE = 0.66;

/** Over the head, and over what tells that they are dizzy. */
const ABOVE_METERS = 0.95;
const BODY_METERS = 1.25;
const BOB_METERS = 0.06;

/** It opens with a jump, and blinks before it is gone. */
const OPEN_SECONDS = 0.18;
const WARNS_SECONDS = 0.9;

/** The eclipse grows until it closes over itself, in an instant. */
const ECLIPSE_SIZE = 1;

/** The light around it has points of two sizes. */
const RAYS = 16;
const LONG_RAY = 0.52;
const SHORT_RAY = 0.4;
const BETWEEN_RAYS = 0.29;
const CLOSES_SECONDS = 0.12;

const AHEAD = new Vector3(0, 0, 1);

/** The four corners, from the top. */
function cornersOf(share: number): readonly (readonly [number, number])[] {
  return [
    [0, TALL * share],
    [WIDE * share, 0],
    [0, -TALL * share],
    [-WIDE * share, 0],
  ];
}

function trace<Line extends Path>(line: Line, share: number): Line {
  for (const [index, [x, y]] of cornersOf(share).entries()) {
    if (index === 0) {
      line.moveTo(x, y);
      continue;
    }

    line.lineTo(x, y);
  }

  line.closePath();

  return line;
}

function createFrame(): BufferGeometry {
  const frame = trace(new Shape(), 1);

  frame.holes.push(trace(new Path(), LINE_SHARE));

  return new ShapeGeometry(frame);
}

function createCorona(): BufferGeometry {
  const corona = new Shape();

  for (let ray = 0; ray < RAYS; ray += 1) {
    const tip = ray % 4 === 0 ? LONG_RAY : SHORT_RAY;
    const reach = ray % 2 === 0 ? tip : BETWEEN_RAYS;
    const angle = (ray / RAYS) * Math.PI * 2;
    const corner = [Math.sin(angle) * reach, Math.cos(angle) * reach] as const;

    if (ray === 0) {
      corona.moveTo(...corner);
      continue;
    }

    corona.lineTo(...corner);
  }

  return new ShapeGeometry(corona);
}

export interface SealMarks {
  object: Group;
  show: (enemies: readonly ShownEnemy[], time: number) => void;
}

function moonSize({ steps }: Seal): number {
  const left = steps * STEP_SECONDS;
  const opened = Math.min((MOON_SEAL.seconds - left) / OPEN_SECONDS, 1);
  const blink = left < WARNS_SECONDS ? 0.8 + 0.2 * Math.sin(left * 24) : 1;

  return (1 + (1 - opened) * 0.9) * blink;
}

function eclipseSize({ steps }: Seal): number {
  return ECLIPSE_SIZE * Math.min((steps * STEP_SECONDS) / CLOSES_SECONDS, 1);
}

/** The diamond over who has the seal of the moons, or the small eclipse that waits to break. */
export function createSealMarks(): SealMarks {
  const shade = new Marks(new ShapeGeometry(trace(new Shape(), 1.22)), "#2a1152", MOST_MARKED);
  const frame = new Marks(createFrame(), "#f5eeff", MOST_MARKED);
  const heart = new Marks(new ShapeGeometry(trace(new Shape(), 0.4)), "#b98aff", MOST_MARKED);
  const corona = new Marks(createCorona(), "#cfa8ff", MOST_MARKED);
  const sun = new Marks(new CircleGeometry(0.27, 28), "#0d0518", MOST_MARKED);
  const all = [shade, frame, heart, corona, sun];
  const turn = new Quaternion();

  function mark(enemy: ShownEnemy, seal: Seal, time: number): void {
    const { kind, x, z, height } = enemy;
    const size = sizeOf(kind);
    const big = 0.85 + size * 0.15;
    const y =
      floorHeightAt({ x, z }) +
      height +
      BODY_METERS * size +
      ABOVE_METERS * big +
      Math.sin(time * 3.4 + x) * BOB_METERS;

    if (seal.kind === "eclipse") {
      const share = big * eclipseSize(seal);

      turn.setFromAxisAngle(AHEAD, time * 6).premultiply(FACING_CAMERA);
      corona.put([x, y, z], share * (1 + 0.1 * Math.sin(time * 30)), turn);
      sun.put([x, y + 0.01, z + 0.02], share, FACING_CAMERA);

      return;
    }

    const share = big * moonSize(seal);

    shade.put([x, y, z], share, FACING_CAMERA);
    frame.put([x, y + 0.01, z + 0.02], share, FACING_CAMERA);
    heart.put([x, y + 0.02, z + 0.04], share * (1 + 0.15 * Math.sin(time * 6)), FACING_CAMERA);
  }

  return {
    object: new Group().add(...all.map(({ object }) => object)),
    show(enemies, time) {
      for (const marks of all) {
        marks.start();
      }

      for (const enemy of enemies) {
        if (enemy.seal !== null && enemy.action.kind !== "dying") {
          mark(enemy, enemy.seal, time);
        }
      }

      for (const marks of all) {
        marks.end();
      }
    },
  };
}
