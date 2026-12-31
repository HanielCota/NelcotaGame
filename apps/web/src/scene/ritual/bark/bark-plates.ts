import { createChance } from "@nelcota/game";
import { BufferAttribute, BufferGeometry, Color, MathUtils, Vector3 } from "three";

import { markPiece } from "./bark-piece";

/** The bark is an egg around the trunk. The branches leave through its open top. */
export const EGG_METERS = 1.9;
const RADII = [
  [0, 0.78],
  [0.32, 1],
  [0.7, 0.84],
  [1, 0.46],
] as const;

const COLUMNS = 6;
const ROWS = 3;
const THICKNESS = 0.15;
const ACROSS = 4;
const UP = 3;
const WHOLE_TURN = Math.PI * 2;

/** The face is on the plate that looks at the camera, and this one breaks last. */
const FACE = { row: 1, column: 0, order: 0.95 };

/** How the plates of one boss look. */
export interface PlateLook {
  /** Each plate takes one of these. */
  readonly tones: readonly string[];
  /** The broken sides of a plate. */
  readonly inside: string;
  /** How much one plate stands out more than the next one, in meters. */
  readonly relief: number;
  /** A ridge from the ground to the top, this many times around. 0 is a smooth bark. */
  readonly ribs: number;
}

/** Meters from the middle to the skin at this height, from 0 to 1. */
export function radiusAt(height: number): number {
  const next = Math.max(
    RADII.findIndex(([place]) => place >= height),
    1,
  );
  const [low, near] = RADII[next - 1] ?? RADII[0];
  const [high, far] = RADII[next] ?? RADII[0];

  return MathUtils.lerp(near, far, MathUtils.smoothstep(height, low, high));
}

interface Plate {
  /** Each one goes from the first number to the second one. */
  readonly turns: readonly [number, number];
  readonly heights: readonly [number, number];
  readonly relief: number;
  readonly ribs: number;
}

function pointOf(plate: Plate, across: number, up: number, depth: number): Vector3 {
  const turn = MathUtils.lerp(...plate.turns, across);
  const height = MathUtils.lerp(...plate.heights, up);
  const rib = plate.ribs === 0 ? 0 : Math.cos(turn * plate.ribs) * 0.06;
  const radius = radiusAt(height) + plate.relief + rib - depth;

  return new Vector3(Math.sin(turn) * radius, height * EGG_METERS, Math.cos(turn) * radius);
}

type Corners = readonly [Vector3, Vector3, Vector3, Vector3];

function skinOf(plate: Plate): Corners[] {
  const quads: Corners[] = [];

  for (let across = 0; across < ACROSS; across += 1) {
    for (let up = 0; up < UP; up += 1) {
      const at = (moreAcross: number, moreUp: number): Vector3 =>
        pointOf(plate, (across + moreAcross) / ACROSS, (up + moreUp) / UP, 0);

      quads.push([at(0, 0), at(1, 0), at(1, 1), at(0, 1)]);
    }
  }

  return quads;
}

/** The four broken sides, from the skin to the hollow. */
function sidesOf(plate: Plate): Corners[] {
  const wall = (from: readonly [number, number], to: readonly [number, number]): Corners => [
    pointOf(plate, ...from, THICKNESS),
    pointOf(plate, ...to, THICKNESS),
    pointOf(plate, ...to, 0),
    pointOf(plate, ...from, 0),
  ];
  const steps = Array.from({ length: ACROSS }, (_, index) => index);

  return [
    ...steps.map((step) => wall([step / ACROSS, 0], [(step + 1) / ACROSS, 0])),
    ...steps.map((step) => wall([(step + 1) / ACROSS, 1], [step / ACROSS, 1])),
    ...[0, 1, 2].map((step) => wall([1, step / UP], [1, (step + 1) / UP])),
    ...[0, 1, 2].map((step) => wall([0, (step + 1) / UP], [0, step / UP])),
  ];
}

function buildShape(quads: readonly { corners: Corners; tone: string }[]): BufferGeometry {
  const positions: number[] = [];
  const colors: number[] = [];

  for (const { corners, tone } of quads) {
    const [first, second, third, fourth] = corners;
    const { r, g, b } = new Color(tone);

    for (const corner of [first, second, third, first, third, fourth]) {
      positions.push(corner.x, corner.y, corner.z);
      colors.push(r, g, b);
    }
  }

  const shape = new BufferGeometry()
    .setAttribute("position", new BufferAttribute(new Float32Array(positions), 3))
    .setAttribute("color", new BufferAttribute(new Float32Array(colors), 3));

  shape.computeVertexNormals();

  return shape;
}

/** Every plate of a bark, each one ready to fall by itself. */
export function createPlates({ tones, inside, relief, ribs }: PlateLook): BufferGeometry[] {
  const chance = createChance(11);
  const width = WHOLE_TURN / COLUMNS;

  return Array.from({ length: COLUMNS * ROWS }, (_, index) => {
    const row = index % ROWS;
    const column = Math.floor(index / ROWS);
    // The middle row is half a plate aside, so the gaps never make one straight line.
    const start = (column - 0.5 + (row === FACE.row ? 0 : 0.5)) * width;
    const plate: Plate = {
      turns: [start, start + width],
      heights: [row / ROWS, (row + 1) / ROWS],
      relief: (chance() - 0.5) * relief * 2,
      ribs,
    };
    const tone = tones[Math.floor(chance() * tones.length)] ?? inside;
    const isFace = row === FACE.row && column === FACE.column;
    const order = isFace ? FACE.order : chance() * 0.9;

    return markPiece(
      buildShape([
        ...skinOf(plate).map((corners) => ({ corners, tone })),
        ...sidesOf(plate).map((corners) => ({ corners, tone: inside })),
      ]),
      pointOf(plate, 0.5, 0.5, THICKNESS / 2),
      order,
    );
  });
}
