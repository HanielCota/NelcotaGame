import {
  type BufferGeometry,
  Color,
  ConeGeometry,
  type Group,
  SphereGeometry,
  TorusGeometry,
  Vector3,
} from "three";

import { dye } from "../../../drawing/shapes/dye";
import { createLimb } from "../../../drawing/shapes/limb";
import { PaintedShape } from "../../../drawing/shapes/painted-shape";
import { createEyes } from "./face";
import { type BodyPart, buildBody } from "./made-body";

const HUSK = "#7a4c2b";
const LIGHT_HUSK = "#94633a";
const TRUNK = "#b08c5e";
const GOLD = "#ffc83d";
const LEAVES = ["#8fc244", "#5f9433"] as const;

/** Fibers go around the husk in uneven lines. */
function createCoconut(radius: number): BufferGeometry {
  return dye(new SphereGeometry(radius, 22, 16), ({ x, y, z }) =>
    Math.sin(Math.atan2(x, z) * 11 + (y / radius) * 5) > 0.35 ? LIGHT_HUSK : HUSK,
  );
}

/** One leaf that hangs from this place, cut at both sides. */
function createLeaf(from: Vector3, to: Vector3, width: number): BufferGeometry {
  const leaf = new PaintedShape();
  const across = new Vector3()
    .subVectors(to, from)
    .cross(new Vector3(0, 0, 1))
    .setLength(width);
  const pieces = 6;

  for (let piece = 0; piece < pieces; piece += 1) {
    const near = from.clone().lerp(to, piece / pieces);
    const far = from.clone().lerp(to, (piece + 1) / pieces);
    const reach = Math.sin(Math.PI * (0.2 + (piece / pieces) * 0.75));

    for (const [index, side] of [1, -1].entries()) {
      const tip = far
        .clone()
        .addScaledVector(across, side * reach)
        .lerp(to, 0.12);
      const corners = side === 1 ? [near, far, tip] : [near, tip, far];

      leaf.addTriangle(corners, new Color(LEAVES[index]));
      leaf.addTriangle(corners.toReversed(), new Color(LEAVES[index]).multiplyScalar(0.7));
    }
  }

  return leaf.build();
}

/** A crown of gold, with leaves that open behind its points. */
function createCrown(): BodyPart[] {
  const band = dye(new TorusGeometry(0.235, 0.05, 8, 24).rotateX(Math.PI / 2), GOLD).translate(
    0,
    1.27,
    0,
  );
  const points = Array.from({ length: 7 }, (_, index) =>
    dye(new ConeGeometry(0.06, 0.19, 6), GOLD)
      .translate(0, 1.37, 0.235)
      .rotateY((index / 7) * Math.PI * 2),
  );
  const leaves = Array.from({ length: 7 }, (_, index) => {
    const turn = ((index + 0.5) / 7) * Math.PI * 2;
    const [x, z] = [Math.sin(turn), Math.cos(turn)];

    return createLeaf(
      new Vector3(x * 0.08, 1.3, z * 0.08),
      new Vector3(x * 0.52, 1.48, z * 0.42 - 0.04),
      0.13,
    );
  });

  return [band, ...points, ...leaves].map((shape) => ({ bone: "head", shape }));
}

function createArm(side: 1 | -1): BodyPart[] {
  const arm = side === 1 ? "armLeft" : "armRight";
  const fore = side === 1 ? "foreLeft" : "foreRight";

  return [
    { bone: arm, shape: createCoconut(0.15).translate(0.46 * side, 0.9, 0) },
    {
      bone: arm,
      shape: dye(createLimb([[0.48 * side, 0.88, 0], [0.55 * side, 0.6, 0.03], 0.1, 0.09]), TRUNK),
    },
    {
      bone: fore,
      shape: dye(
        createLimb([[0.55 * side, 0.6, 0.03], [0.57 * side, 0.38, 0.05], 0.09, 0.11]),
        TRUNK,
      ),
    },
    { bone: fore, shape: createCoconut(0.19).translate(0.57 * side, 0.26, 0.06) },
  ];
}

/** Four leaves of the palm behind him, which the wind of a run lifts. */
function createCape(): BodyPart[] {
  return [-0.3, -0.1, 0.1, 0.3].map((x) => ({
    bone: "cape",
    shape: createLeaf(new Vector3(x * 0.8, 0.98, -0.32), new Vector3(x * 1.7, 0.1, -0.5), 0.2),
  }));
}

function createTorso(): BodyPart[] {
  const apple = dye(new SphereGeometry(0.4, 22, 16).scale(1.04, 1, 0.92), ({ y, z }) =>
    y < 0.02 && z > 0.1 ? "#ffcf52" : "#f08a24",
  ).translate(0, 0.66, 0);
  const belt = dye(
    new TorusGeometry(0.37, 0.05, 8, 24).rotateX(Math.PI / 2).scale(1.04, 1, 0.94),
    "#5f9433",
  ).translate(0, 0.46, 0);
  const seal = dye(new SphereGeometry(0.09, 10, 8).scale(1, 1, 0.5), GOLD).translate(0, 0.46, 0.37);

  return [apple, belt, seal].map((shape) => ({ bone: "chest", shape }));
}

/** The king of the grove: the fruit of a cashew tree that put on a coconut and never took it off. */
export function createCoconutKingBody(): Group {
  const legs = [1, -1].flatMap((side): BodyPart[] => [
    {
      bone: side === 1 ? "legLeft" : "legRight",
      shape: dye(createLimb([[0.18 * side, 0.4, 0], [0.2 * side, 0.18, 0], 0.13, 0.12]), TRUNK),
    },
    {
      bone: side === 1 ? "shinLeft" : "shinRight",
      shape: createCoconut(0.15)
        .scale(1, 0.75, 1.25)
        .translate(0.2 * side, 0.1, 0.04),
    },
  ]);
  const mouth = dye(new SphereGeometry(0.13, 12, 8).scale(1.35, 0.55, 0.4), "#2c150d").translate(
    0,
    0.96,
    0.25,
  );
  const teeth = [-0.09, 0.09].map((x): BodyPart => ({
    bone: "head",
    shape: dye(new ConeGeometry(0.035, 0.09, 5), "#fff4dc").translate(x, 0.95, 0.31),
  }));

  return buildBody({
    joints: {
      body: [0, 0, 0],
      chest: [0, 0.42, 0],
      head: [0, 0.92, 0],
      armLeft: [0.44, 0.92, 0],
      foreLeft: [0.55, 0.6, 0.03],
      armRight: [-0.44, 0.92, 0],
      foreRight: [-0.55, 0.6, 0.03],
      legLeft: [0.18, 0.4, 0],
      shinLeft: [0.2, 0.2, 0],
      legRight: [-0.18, 0.4, 0],
      shinRight: [-0.2, 0.2, 0],
      cape: [0, 0.98, -0.3],
    },
    parts: [
      ...createTorso(),
      { bone: "head", shape: createCoconut(0.3).scale(1.02, 0.95, 0.96).translate(0, 1.08, 0) },
      { bone: "head", shape: mouth },
      ...teeth,
      ...createEyes({ at: [0.12, 1.12, 0.26], radius: 0.085, color: "#fff2a8" }),
      ...createCrown(),
      ...createCape(),
      ...createArm(1),
      ...createArm(-1),
      ...legs,
    ],
  });
}
