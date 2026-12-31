import {
  type BufferGeometry,
  CatmullRomCurve3,
  Color,
  ConeGeometry,
  Float32BufferAttribute,
  type Group,
  SphereGeometry,
  TubeGeometry,
  Vector3,
} from "three";

import { dye } from "../../../drawing/shapes/dye";
import { createLimb } from "../../../drawing/shapes/limb";
import { PaintedShape } from "../../../drawing/shapes/painted-shape";
import { createEyes, createNut } from "./face";
import { type BodyPart, buildBody } from "./made-body";

const SCALES = new Color("#e8451d");
const BANDS = new Color("#8f1f1e");
const BELLY = new Color("#ffcf57");
const FLAME = new Color("#ff8a1c");
const HOT_FLAME = new Color("#ffd84a");
const FANG = "#fff4dc";
const SIDES = 12;

/** Turns of the body on the ground. */
const COILS = 2.1;
const COIL_POINTS = 26;

interface Tube {
  readonly points: readonly Vector3[];
  /** At its start and at its end. */
  readonly widths: readonly [number, number];
  readonly bands: number;
}

function colorOfScale(outside: Vector3, band: number): Color {
  if (outside.z > 0.5 && Math.abs(outside.y) < 0.9) {
    return BELLY;
  }

  return band % 3 === 0 ? BANDS : SCALES;
}

/** A round body along a curve, which gets thinner, with a dark band every so often. */
function createTube({ points, widths, bands }: Tube): BufferGeometry {
  const curve = new CatmullRomCurve3([...points]);
  const pieces = points.length * 5;
  const tube = new TubeGeometry(curve, pieces, 1, SIDES);
  const corners = tube.getAttribute("position");
  const colors = new Float32Array(corners.count * 3);
  const middle = new Vector3();
  const corner = new Vector3();

  for (let index = 0; index < corners.count; index += 1) {
    const share = Math.floor(index / (SIDES + 1)) / pieces;

    curve.getPointAt(share, middle);
    corner.fromBufferAttribute(corners, index).sub(middle);
    colorOfScale(corner, Math.floor(share * bands)).toArray(colors, index * 3);
    corner.multiplyScalar(widths[0] + (widths[1] - widths[0]) * Math.sqrt(share)).add(middle);
    corners.setXYZ(index, corner.x, corner.y, corner.z);
  }

  tube.computeVertexNormals();

  return tube.setAttribute("color", new Float32BufferAttribute(colors, 3));
}

/** The body rests on the ground in a spiral, from the tail to where it rises. */
function createCoils(): BufferGeometry {
  const points = Array.from({ length: COIL_POINTS }, (_, index) => {
    const share = index / (COIL_POINTS - 1);
    const turn = share * COILS * Math.PI * 2 + 0.6;
    const away = 0.56 - share * 0.38;

    return new Vector3(Math.sin(turn) * away, 0.13 + share * share * 0.26, Math.cos(turn) * away);
  });

  return createTube({ points, widths: [0.012, 0.18], bands: 30 });
}

function createNeck(): BufferGeometry {
  const points = [
    [0, 0.26, -0.12],
    [0, 0.5, -0.26],
    [0, 0.78, -0.2],
    [0, 1, -0.02],
    [0, 1.08, 0.14],
  ].map(([x = 0, y = 0, z = 0]) => new Vector3(x, y, z));

  return createTube({ points, widths: [0.2, 0.16], bands: 9 });
}

/** Tongues of fire that leave one place, seen from both sides. */
function createFlames(from: Vector3, tips: readonly Vector3[], width: number): BufferGeometry {
  const flames = new PaintedShape();
  const across = new Vector3(0, width, 0);

  for (const tip of tips) {
    const high = from.clone().add(across);
    const low = from.clone().sub(across);
    const heart = from.clone().lerp(tip, 0.62);

    for (const [corners, color] of [
      [[high, low, tip], FLAME],
      [[high.clone().lerp(from, 0.4), low.clone().lerp(from, 0.4), heart], HOT_FLAME],
    ] as const) {
      const near = corners.map((corner) =>
        corner.clone().setZ(corner.z + (color === HOT_FLAME ? 0.012 : 0)),
      );

      flames.addTriangle(near, color);
      flames.addTriangle(
        corners
          .map((corner) => corner.clone().setZ(corner.z - (color === HOT_FLAME ? 0.012 : 0)))
          .toReversed(),
        color,
      );
    }
  }

  return flames.build();
}

/** Where others have arms it has wings of fire, which open before every attack. */
function createWing(side: 1 | -1): BodyPart[] {
  const at = (x: number, y: number, z: number): Vector3 => new Vector3(x * side, y, z);

  return [
    {
      bone: side === 1 ? "armLeft" : "armRight",
      shape: createFlames(at(0.1, 0.84, -0.12), [at(0.5, 0.62, -0.16), at(0.34, 0.42, -0.14)], 0.1),
    },
    {
      bone: side === 1 ? "foreLeft" : "foreRight",
      shape: createFlames(at(0.26, 0.6, -0.14), [at(0.56, 0.3, -0.12), at(0.32, 0.16, -0.1)], 0.08),
    },
  ];
}

function createHead(): BodyPart[] {
  const mouth = dye(new SphereGeometry(0.15, 12, 8).scale(1.1, 0.42, 1), "#3a0f12").translate(
    0,
    1.03,
    0.33,
  );
  const skull = new SphereGeometry(0.23, 18, 14).scale(1.08, 0.74, 1.2);
  const jaw = dye(new SphereGeometry(0.16, 12, 8).scale(1.05, 0.4, 1.15), "#ffcf57").translate(
    0,
    0.955,
    0.27,
  );
  const horns = [1, -1].map((side) =>
    dye(createLimb([[0.13 * side, 1.25, 0.1], [0.27 * side, 1.5, -0.16], 0.055, 0.012]), "#4a1a18"),
  );
  const fangs = [1, -1].map((side) =>
    dye(new ConeGeometry(0.026, 0.12, 6), FANG)
      .rotateX(Math.PI)
      .translate(0.09 * side, 1.02, 0.44),
  );

  return [
    dye(skull, ({ y }) => (y > -0.04 ? "#e8451d" : "#ffcf57")).translate(0, 1.15, 0.2),
    mouth,
    jaw,
    createNut(0.075, "#ffd84a").translate(0, 1.33, 0.22),
    ...horns,
    ...fangs,
  ].map((shape) => ({ bone: "head", shape }));
}

/** The boitatá: a snake of fire that keeps in its eyes the light of everything it burned. */
export function createSerpentBody(): Group {
  const mane = createFlames(
    new Vector3(0, 1.08, -0.02),
    [
      new Vector3(0.26, 1.34, -0.34),
      new Vector3(-0.26, 1.34, -0.34),
      new Vector3(0.12, 1.5, -0.4),
      new Vector3(-0.12, 1.5, -0.4),
      new Vector3(0.24, 1, -0.44),
      new Vector3(-0.24, 1, -0.44),
    ],
    0.1,
  );

  return buildBody({
    joints: {
      body: [0, 0, 0],
      chest: [0, 0.34, -0.12],
      head: [0, 1.04, 0.06],
      armLeft: [0.1, 0.84, -0.12],
      foreLeft: [0.26, 0.6, -0.14],
      armRight: [-0.1, 0.84, -0.12],
      foreRight: [-0.26, 0.6, -0.14],
      cape: [0, 1.08, -0.02],
    },
    parts: [
      { bone: "body", shape: createCoils() },
      { bone: "chest", shape: createNeck() },
      { bone: "cape", shape: mane },
      ...createHead(),
      ...createEyes({ at: [0.135, 1.21, 0.36], radius: 0.075, color: "#fff9b8" }),
      ...createWing(1),
      ...createWing(-1),
    ],
  });
}
