import { disc, MAP_RADIUS, scatter, type Spot } from "@nelcota/game";
import { Color, CylinderGeometry, Group, Matrix4, Vector3 } from "three";
import { attribute, positionLocal } from "three/tsl";

import { byChunk, createInstances, placeMatrix } from "../drawing/instances";
import { windPush } from "../drawing/motion/wind";
import { createFlatPaint, createToonPaint } from "../drawing/paint/toon";
import { PaintedShape } from "../drawing/shapes/painted-shape";

const BLADES = 7;
const STEMS = [
  { x: 0.05, z: 0.02, height: 1.35 },
  { x: -0.14, z: 0.1, height: 1.1 },
  { x: 0.12, z: -0.14, height: 1.22 },
];

/** They drink from the shore, and leave some of it open for who walks there. */
function drinks({ x, z, terrain, built, chance }: Spot): boolean {
  const isMud = terrain.soil > 0.4;
  const isOnTheWay = terrain.path < 0.7 && !isMud;

  if (built < 0.2 || isOnTheWay || Math.abs(terrain.water) > 0.45) {
    return false;
  }

  const patch = Math.sin(x * 0.6 + 2) + Math.sin(z * 0.7);

  return chance < (isMud ? 0.42 : 0.2) + patch * 0.14;
}

/** Long blades that open to every side and bend at the end. */
function createBlades(): PaintedShape {
  const shape = new PaintedShape();

  for (let blade = 0; blade < BLADES; blade += 1) {
    const angle = (blade / BLADES) * Math.PI * 2;
    const height = 0.8 + (blade % 3) * 0.16;
    const outward = new Vector3(Math.cos(angle), 0, Math.sin(angle));
    const side = new Vector3(-outward.z, 0, outward.x).multiplyScalar(0.035);
    const color = new Color(blade % 2 === 0 ? "#7f9f3f" : "#6a8c36");
    const root = outward.clone().multiplyScalar(0.05);
    const middle = outward
      .clone()
      .multiplyScalar(0.18)
      .setY(height * 0.65);
    const tip = outward.clone().multiplyScalar(0.42).setY(height);

    shape.addQuad(
      [root.clone().sub(side), root.clone().add(side)],
      [middle.clone().sub(side), middle.clone().add(side)],
      color,
    );
    shape.addTriangle([middle.clone().sub(side), tip, middle.clone().add(side)], color);
  }

  return shape;
}

export function createCattails(): Group {
  const cattails = new Group();
  const blades = createBlades().build();
  const height = attribute<"vec3">("position", "vec3").y;
  const green = createFlatPaint({
    vertexColors: true,
    positionNode: positionLocal.add(windPush(height.mul(height).mul(0.05), positionLocal)),
  });
  const stem = new CylinderGeometry(0.012, 0.018, 1, 5).translate(0, 0.5, 0);
  const head = new CylinderGeometry(0.052, 0.052, 0.3, 8);
  const stemPaint = createToonPaint({ color: "#8a9a48" });
  const headPaint = createToonPaint({ color: "#7a4a26" });
  const spots = scatter({
    squareMeters: 0.95,
    key: 61,
    within: disc(0, 0, MAP_RADIUS),
    accept: drinks,
  });

  for (const chunk of byChunk(spots)) {
    const places = chunk.map(({ x, z, turn, size }) =>
      placeMatrix({ x, y: -0.12, z, turn, scale: 0.8 + size * 0.45 }),
    );
    const stems = places.flatMap((place) =>
      STEMS.map((one) => ({
        ...one,
        place: place.clone().multiply(new Matrix4().makeTranslation(one.x, 0, one.z)),
      })),
    );

    cattails.add(
      createInstances({ geometry: blades, material: green }, places),
      createInstances(
        { geometry: stem, material: stemPaint, castShadow: false },
        stems.map((one) => one.place.clone().scale(new Vector3(1, one.height, 1))),
      ),
      createInstances(
        { geometry: head, material: headPaint },
        stems.map((one) =>
          one.place.clone().multiply(new Matrix4().makeTranslation(0, one.height - 0.18, 0)),
        ),
      ),
    );
  }

  return cattails;
}
