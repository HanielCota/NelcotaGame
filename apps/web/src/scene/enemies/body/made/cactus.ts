import {
  type BufferGeometry,
  CapsuleGeometry,
  ConeGeometry,
  type Group,
  SphereGeometry,
  TorusGeometry,
} from "three";

import { dye } from "../../../drawing/shapes/dye";
import { createEyes, createNut } from "./face";
import { type BodyPart, buildBody } from "./made-body";

const RIBS = 8;
const RIDGE = "#6ea653";
const VALLEY = "#386a40";
const LEATHER = "#7b4a2a";
const GOLD = "#f4c542";

/** A round piece with ribs, as the skin of a cactus, around its own middle. */
function createRibbed(radius: number, meters: number): BufferGeometry {
  const shape = new CapsuleGeometry(radius, meters, 7, RIBS * 5, 5);
  const corners = shape.getAttribute("position");

  for (let index = 0; index < corners.count; index += 1) {
    const turn = Math.atan2(corners.getX(index), corners.getZ(index));
    const rib = 1 + Math.cos(turn * RIBS) * 0.09;

    corners.setXYZ(
      index,
      corners.getX(index) * rib,
      corners.getY(index),
      corners.getZ(index) * rib,
    );
  }

  shape.computeVertexNormals();

  return dye(shape, ({ x, z }) => (Math.cos(Math.atan2(x, z) * RIBS) > 0.05 ? RIDGE : VALLEY));
}

/** Thorns around a piece, in rings. The middle of the front stays free for the face. */
function createThorns(
  radius: number,
  heights: readonly number[],
  isFaceFree: boolean,
): BufferGeometry[] {
  return heights.flatMap((height, ring) =>
    Array.from({ length: RIBS }, (_, index) => ((index + (ring % 2) / 2) / RIBS) * Math.PI * 2)
      .filter((turn) => !isFaceFree || Math.cos(turn) < 0.6)
      .map((turn) =>
        dye(new ConeGeometry(0.024, 0.15, 5), "#f5edc4")
          .rotateX(Math.PI / 2)
          .translate(0, height, radius + 0.06)
          .rotateY(turn),
      ),
  );
}

function createArm(side: 1 | -1): BodyPart[] {
  const arm = side === 1 ? "armLeft" : "armRight";
  const fore = side === 1 ? "foreLeft" : "foreRight";
  const place = (shape: BufferGeometry, x: number, y: number): BufferGeometry =>
    shape.translate(x * side, y, 0.02);

  return [
    { bone: arm, shape: place(createRibbed(0.12, 0.12), 0.43, 0.78) },
    { bone: fore, shape: place(createRibbed(0.17, 0.2), 0.47, 0.44) },
    ...createThorns(0.17, [-0.1, 0.03, 0.16], false).map((shape): BodyPart => ({
      bone: fore,
      shape: place(shape, 0.47, 0.42),
    })),
    {
      bone: fore,
      shape: place(dye(new SphereGeometry(0.075, 9, 7), "#f58bb0"), 0.47, 0.16),
    },
  ];
}

/** The hat of the old outlaws of the dry lands, folded up as a half moon, with a star. */
function createHat(): BodyPart[] {
  const moon = dye(
    new SphereGeometry(0.4, 22, 10, 0, Math.PI * 2, 0, Math.PI / 2).scale(1.12, 0.74, 0.34),
    LEATHER,
  ).translate(0, 1.21, 0);
  const band = dye(
    new TorusGeometry(0.29, 0.04, 7, 24).rotateX(Math.PI / 2).scale(1, 1, 0.95),
    "#4c2b18",
  ).translate(0, 1.22, 0);
  const coins = [-0.26, 0, 0.26].map((x) =>
    dye(new SphereGeometry(x === 0 ? 0.075 : 0.05, 6, 5).scale(1, 1, 0.45), GOLD).translate(
      x,
      1.35 - Math.abs(x) * 0.2,
      0.14 - Math.abs(x) * 0.06,
    ),
  );

  return [moon, band, ...coins].map((shape) => ({ bone: "head", shape }));
}

/** A cashew that the thorns of the mandacaru kept alive, with the hat of an outlaw. */
export function createCactusBody(): Group {
  const legs = [1, -1].map((side): BodyPart => ({
    bone: side === 1 ? "legLeft" : "legRight",
    shape: createRibbed(0.13, 0.1).translate(0.17 * side, 0.18, 0),
  }));
  const mouth = dye(new SphereGeometry(0.11, 10, 8).scale(1.4, 0.5, 0.4), "#2b1a14").translate(
    0,
    0.93,
    0.27,
  );

  return buildBody({
    joints: {
      body: [0, 0, 0],
      chest: [0, 0.38, 0],
      head: [0, 0.9, 0],
      armLeft: [0.36, 0.86, 0],
      foreLeft: [0.46, 0.64, 0.02],
      armRight: [-0.36, 0.86, 0],
      foreRight: [-0.46, 0.64, 0.02],
      legLeft: [0.17, 0.3, 0],
      shinLeft: [0.17, 0.16, 0],
      legRight: [-0.17, 0.3, 0],
      shinRight: [-0.17, 0.16, 0],
    },
    parts: [
      { bone: "chest", shape: createRibbed(0.33, 0.26).translate(0, 0.6, 0) },
      ...createThorns(0.33, [-0.12, 0.04, 0.2], false).map((shape): BodyPart => ({
        bone: "chest",
        shape: shape.translate(0, 0.58, 0),
      })),
      { bone: "chest", shape: createNut(0.12, "#e2682c").translate(0, 0.62, 0.32) },
      { bone: "head", shape: createRibbed(0.29, 0.06).translate(0, 1.06, 0) },
      ...createThorns(0.29, [1.02], true).map((shape): BodyPart => ({ bone: "head", shape })),
      { bone: "head", shape: mouth },
      ...createEyes({ at: [0.12, 1.08, 0.27], radius: 0.085 }),
      ...createHat(),
      ...createArm(1),
      ...createArm(-1),
      ...legs,
    ],
  });
}
