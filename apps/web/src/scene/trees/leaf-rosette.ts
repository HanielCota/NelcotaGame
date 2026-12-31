import { type BufferGeometry, Color, Euler, Matrix4, Vector3 } from "three";

import { OUTLINE_COLOR } from "../drawing/paint/outline";
import { PaintedShape } from "../drawing/shapes/painted-shape";

const ROWS = 7;
const RIM_METERS = 0.02; // thinner than this, it is less than one pixel wide and breaks into dots
const VEIN_WIDTH = 0.05;
const SKY = new Vector3(0, 1, 0);

interface LeafRing {
  leaves: number;
  length: number;
  tilt: number;
  firstAngle: number;
  light: string;
  dark: string;
}

// The young leaves in the middle are lighter and stand up. The old ones hang around them.
const RINGS: LeafRing[] = [
  { leaves: 5, length: 0.62, tilt: 0.75, firstAngle: 0, light: "#a9bf38", dark: "#8fab31" },
  { leaves: 7, length: 0.8, tilt: 0.12, firstAngle: 0.4, light: "#7f9f2f", dark: "#6b8b2a" },
  { leaves: 6, length: 0.74, tilt: -0.5, firstAngle: 0.1, light: "#5d7f29", dark: "#4c6d25" },
];

/** Narrow at the stem and round at the tip, as a cashew leaf. */
function halfWidthAt(along: number): number {
  return 0.3 * Math.sin(Math.PI * along ** 1.35) ** 0.75 + 0.012;
}

function pointOf(ring: LeafRing, along: number, across: number): Vector3 {
  const droop = 0.22 * along * along;
  const fold = 0.12 * Math.abs(across);

  return new Vector3(across * ring.length, fold * ring.length - droop, along * ring.length);
}

/** From one edge to the other: outline, dark half, vein, light half, outline. */
function stripsOf(ring: LeafRing, along: number): number[] {
  const half = halfWidthAt(along);
  const rim = half + RIM_METERS / ring.length;
  const vein = Math.min(VEIN_WIDTH * (1 - along) * 0.5, half * 0.5);

  return [-rim, -half, -vein, vein, half, rim];
}

function addLeaf(rosette: PaintedShape, ring: LeafRing, angle: number): void {
  const vein = new Color(ring.light).lerp(new Color("#f0e58a"), 0.55);
  const outline = new Color(OUTLINE_COLOR);
  const colors = [outline, new Color(ring.dark), vein, new Color(ring.light), outline];
  const turn = new Matrix4().makeRotationFromEuler(new Euler(-ring.tilt, angle, 0, "YXZ"));

  for (let row = 0; row < ROWS; row += 1) {
    const [near, far] = [row / ROWS, (row + 1) / ROWS];
    const [nearStrips, farStrips] = [stripsOf(ring, near), stripsOf(ring, far)];

    colors.forEach((color, strip) => {
      const at = (along: number, strips: number[], side: number): Vector3 =>
        pointOf(ring, along, strips[strip + side] ?? 0).applyMatrix4(turn);

      rosette.addQuad(
        [at(near, nearStrips, 0), at(near, nearStrips, 1)],
        [at(far, farStrips, 0), at(far, farStrips, 1)],
        color,
        // All leaves take the light from above, so the crown reads as one shape, not as confetti.
        SKY,
      );
    });
  }
}

/** A bunch of leaves around the end of a branch. */
export function createLeafRosette(): BufferGeometry {
  const rosette = new PaintedShape();

  for (const ring of RINGS) {
    for (let leaf = 0; leaf < ring.leaves; leaf += 1) {
      addLeaf(rosette, ring, ring.firstAngle + (leaf / ring.leaves) * Math.PI * 2);
    }
  }

  return rosette.build();
}
