import { BoxGeometry, type BufferGeometry, ConeGeometry, type Group, SphereGeometry } from "three";

import { dye } from "../../../drawing/shapes/dye";
import { createLimb } from "../../../drawing/shapes/limb";
import { createEyes, createNut } from "./face";
import { type BodyPart, buildBody } from "./made-body";

const SHELL = "#e4502c";
const DARK_SHELL = "#b4351f";
const BELLY = "#ffd9a3";
const LEG_TURNS = [0.5, 0, -0.5];

/** A half of the claw: thick at the hand and sharp at the end, with teeth inside. */
function createFinger(side: 1 | -1, isUpper: boolean): BufferGeometry {
  const lift = isUpper ? 1 : -1;

  return dye(new ConeGeometry(0.13, 0.44, 9), isUpper ? SHELL : DARK_SHELL)
    .rotateX(Math.PI / 2 + lift * 0.22)
    .translate(0.76 * side, 0.36 + lift * 0.105, 0.86);
}

function createClaw(side: 1 | -1): BodyPart[] {
  const arm = side === 1 ? "armLeft" : "armRight";
  const fore = side === 1 ? "foreLeft" : "foreRight";

  return [
    {
      bone: arm,
      shape: dye(
        createLimb([[0.56 * side, 0.6, 0.22], [0.74 * side, 0.4, 0.34], 0.1, 0.09]),
        DARK_SHELL,
      ),
    },
    {
      bone: fore,
      shape: dye(new SphereGeometry(0.23, 14, 10).scale(0.85, 1, 1.15), ({ y }) =>
        y < -0.08 ? BELLY : SHELL,
      ).translate(0.76 * side, 0.36, 0.52),
    },
    { bone: fore, shape: createFinger(side, true) },
    { bone: fore, shape: createFinger(side, false) },
  ];
}

/** Three legs on each side. They move together, so their knees stay as they are. */
function createLegs(side: 1 | -1): BodyPart[] {
  const leg = side === 1 ? "legLeft" : "legRight";

  return LEG_TURNS.flatMap((turn) => {
    const knee = [0.98 * side, 0.6, turn * 0.95 - 0.1] as const;

    return [
      {
        bone: leg,
        shape: dye(
          createLimb([[0.42 * side, 0.44, turn * 0.6 - 0.08], knee, 0.085, 0.07]),
          DARK_SHELL,
        ),
      },
      {
        bone: leg,
        shape: dye(createLimb([knee, [1.2 * side, 0, turn * 1.25 - 0.1], 0.075, 0.02]), SHELL),
      },
    ] as const;
  });
}

function createShell(): BodyPart[] {
  const bumps = [
    [0.3, 0.98, -0.12, 0.09],
    [-0.32, 0.97, -0.08, 0.1],
    [0.52, 0.8, -0.2, 0.08],
    [-0.54, 0.8, -0.16, 0.07],
    [0, 0.97, -0.36, 0.08],
  ] as const;
  const mouth = dye(new SphereGeometry(0.17, 12, 8).scale(1.5, 0.62, 0.4), "#5b1c17").translate(
    0,
    0.55,
    0.53,
  );
  const teeth = [-0.13, 0.13].map((x) =>
    dye(new BoxGeometry(0.08, 0.11, 0.05), "#fff4dc").translate(x, 0.6, 0.6),
  );

  return [
    dye(new SphereGeometry(0.6, 24, 16).scale(1.14, 0.62, 0.9), ({ y, z }) =>
      y < -0.06 && z > -0.2 ? BELLY : SHELL,
    ).translate(0, 0.66, 0),
    ...bumps.map(([x, y, z, radius]) =>
      dye(new SphereGeometry(radius, 9, 7), DARK_SHELL).translate(x, y, z),
    ),
    createNut(0.17, "#a08a62").rotateY(0.25).translate(0, 1.02, -0.06),
    mouth,
    ...teeth,
  ].map((shape) => ({ bone: "chest", shape }));
}

/** A cashew that grew a shell in the sea: low, wide, with two claws bigger than its face. */
export function createCrabBody(): Group {
  const stalks = [1, -1].map((side): BodyPart => ({
    bone: "head",
    shape: dye(
      createLimb([[0.17 * side, 0.86, 0.34], [0.23 * side, 1.2, 0.42], 0.06, 0.05]),
      SHELL,
    ),
  }));

  return buildBody({
    joints: {
      body: [0, 0, 0],
      chest: [0, 0.45, 0],
      head: [0, 0.88, 0.3],
      armLeft: [0.56, 0.62, 0.22],
      foreLeft: [0.74, 0.42, 0.34],
      armRight: [-0.56, 0.62, 0.22],
      foreRight: [-0.74, 0.42, 0.34],
      legLeft: [0.42, 0.46, 0],
      legRight: [-0.42, 0.46, 0],
    },
    parts: [
      ...createShell(),
      ...stalks,
      ...createEyes({ at: [0.23, 1.28, 0.44], radius: 0.13 }),
      ...createClaw(1),
      ...createClaw(-1),
      ...createLegs(1),
      ...createLegs(-1),
    ],
  });
}
