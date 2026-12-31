import { ConeGeometry, CylinderGeometry, DoubleSide, PlaneGeometry, SphereGeometry } from "three";

import { createToonPaint } from "../../drawing/paint/toon";
import { dye } from "../../drawing/shapes/dye";
import { joinShapes } from "../../drawing/shapes/join";
import type { ThingPart } from "./thing";

const PANELS = 8;
const TOP_METERS = 2.25;
const TILT = 0.16;

function isColored(x: number, z: number): boolean {
  return Math.floor((Math.atan2(x, z) / (Math.PI * 2) + 1) * PANELS) % 2 === 0;
}

/** A parasol with a towel in its shade, both in stripes. */
export function createParasol(): ThingPart[] {
  // Each triangle has a single color, so the middle of it says which one.
  const cloth = new ConeGeometry(1.35, 0.62, PANELS, 1, true).toNonIndexed();
  const corners = cloth.getAttribute("position");
  const shade = dye(cloth, "#fff6e6");
  const colors = shade.getAttribute("color");

  for (let index = 0; index < corners.count; index += 3) {
    const x = corners.getX(index) + corners.getX(index + 1) + corners.getX(index + 2);
    const z = corners.getZ(index) + corners.getZ(index + 1) + corners.getZ(index + 2);

    if (isColored(x, z)) {
      for (const corner of [index, index + 1, index + 2]) {
        colors.setXYZ(corner, 0.83, 0.1, 0.08);
      }
    }
  }

  const pole = dye(new CylinderGeometry(0.035, 0.035, TOP_METERS, 7), "#f4e6c8").translate(
    0,
    TOP_METERS / 2,
    0,
  );
  const tip = dye(new SphereGeometry(0.07, 8, 6), "#d62d22").translate(0, TOP_METERS + 0.34, 0);
  const towel = dye(new PlaneGeometry(0.8, 1.7, 1, 6), ({ y }) =>
    Math.floor(y * 3.5 + 10) % 2 === 0 ? "#2f9fc4" : "#f7f0dc",
  )
    .rotateX(-Math.PI / 2)
    .translate(0.75, 0.04, 0.35);

  return [
    {
      geometry: joinShapes([
        shade.translate(0, TOP_METERS, 0).rotateZ(TILT),
        pole.rotateZ(TILT),
        tip.rotateZ(TILT),
        towel,
      ]),
      material: createToonPaint({ vertexColors: true, side: DoubleSide }),
    },
  ];
}
