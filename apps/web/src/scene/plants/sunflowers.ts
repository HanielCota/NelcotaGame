import { SUNFLOWERS } from "@nelcota/game";
import { CylinderGeometry, Group, MathUtils, Matrix4, SphereGeometry, Vector3 } from "three";

import { createInstances } from "../drawing/instances";
import { createOutlines } from "../drawing/paint/outline";
import { createToonPaint } from "../drawing/paint/toon";
import { PaintedShape } from "../drawing/painted-shape";
import { addFlower, createPetalPaint, type FlowerKind } from "./flower-shape";

const SUNFLOWER: FlowerKind = {
  petal: "#f8c22e",
  heart: "#7a4a22",
  petals: 13,
  radius: 0.36,
  heartSize: 0.5,
};
const STEM_METERS = 1.25;
const FACE_TILT = 0.75; // the flowers look at the late sun, and the player sees their faces

/** The small crop beside the trail that leaves the ranch. */
export function createSunflowers(): Group {
  const crop = new Group();
  const face = new PaintedShape();

  addFlower(face, SUNFLOWER, new Vector3());

  const places = SUNFLOWERS.map(({ x, z }, index) =>
    new Matrix4()
      .makeRotationY((MathUtils.seededRandom(index + 5000) - 0.5) * 0.7)
      .scale(new Vector3().setScalar(0.85 + MathUtils.seededRandom() * 0.3))
      .setPosition(x, 0, z),
  );
  const stem = new CylinderGeometry(0.028, 0.045, STEM_METERS, 6).translate(0, STEM_METERS / 2, 0);
  const leaf = new SphereGeometry(0.2, 7, 5).scale(1, 0.12, 0.5);
  const green = createToonPaint({ color: "#6f9a35" });

  const leaves = places.flatMap((place) =>
    [0.4, 0.75].flatMap((height, pair) =>
      [0.17, -0.17].map((side) =>
        place
          .clone()
          .multiply(new Matrix4().makeRotationZ(side * 2).setPosition(side, height, pair * 0.08)),
      ),
    ),
  );

  crop.add(
    createOutlines(stem, places),
    createInstances({ geometry: stem, material: green }, places),
    createInstances({ geometry: leaf, material: green }, leaves),
    createInstances(
      {
        geometry: face.build().rotateX(FACE_TILT).translate(0, STEM_METERS, 0.04),
        material: createPetalPaint(0),
      },
      places,
    ),
  );

  return crop;
}
