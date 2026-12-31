import { type BufferGeometry, ConeGeometry, Group, SphereGeometry, TorusGeometry } from "three";

import { dye } from "../drawing/shapes/dye";
import { createPart } from "./pet-part";

const FEATHERS = "#35c75f";
const BELLY = "#e4f7a0";
const WING = "#12935a";
const BEAK = "#ff7a1a";
const MOUTH = "#c22a3a";
const CHEEK = "#ffa27a";
const INK = "#3b2618";

const FLAPS_PER_SECOND = 6;
const FLAP = 0.8;

const LAUGHS_PER_SECOND = 4.5;
const OPEN_BEAK = 0.75;
const HEAD_BACK = 0.4;

/** Into the circle that he flies. */
const LEAN = -0.25;

export interface Bird {
  readonly object: Group;
  /** Moves the wings and, as loud as asked for, the beak. It looks to +Z. */
  move: (seconds: number, laugh: number) => void;
}

function createBody(): BufferGeometry[] {
  const tail = [-0.3, 0, 0.3].map((turn) =>
    dye(new SphereGeometry(1, 8, 6).scale(0.045, 0.018, 0.17), WING)
      .translate(0, 0, -0.15)
      .rotateY(turn)
      .rotateX(0.35)
      .translate(0, 0.02, -0.17),
  );

  return [
    dye(new SphereGeometry(0.19, 20, 14).scale(0.95, 0.95, 1.2), ({ y, z }) =>
      y < -0.03 + z * 0.25 ? BELLY : FEATHERS,
    ),
    ...tail,
  ];
}

/** Eyes closed from so much laughing: two arcs that look up. */
function createHead(): BufferGeometry[] {
  const pairs = [-1, 1].flatMap((side) => [
    dye(new TorusGeometry(0.04, 0.014, 6, 10, Math.PI), INK)
      .rotateX(-0.6)
      .rotateY(side * 0.55)
      .translate(side * 0.082, 0.18, 0.14),
    dye(new SphereGeometry(0.03, 8, 6).scale(1, 0.7, 0.5), CHEEK)
      .rotateY(side * 0.8)
      .translate(side * 0.125, 0.11, 0.125),
  ]);
  const tuft = [-0.5, 0, 0.5].map((lean) =>
    dye(new ConeGeometry(0.024, 0.13, 6), WING)
      .translate(0, 0.06, 0)
      .rotateZ(lean)
      .rotateX(-0.4)
      .translate(0, 0.24, 0),
  );

  return [
    dye(new SphereGeometry(0.165, 18, 14), FEATHERS).translate(0, 0.1, 0.02),
    dye(new ConeGeometry(0.062, 0.15, 10).scale(1, 1, 0.55), BEAK)
      .rotateX(Math.PI / 2)
      .translate(0, 0.095, 0.235),
    ...pairs,
    ...tuft,
  ];
}

function createJaw(): BufferGeometry[] {
  return [
    dye(new ConeGeometry(0.05, 0.12, 10).scale(1, 1, 0.4), BEAK)
      .rotateX(Math.PI / 2)
      .translate(0, -0.012, 0.06),
    dye(new SphereGeometry(1, 8, 6).scale(0.034, 0.012, 0.05), MOUTH).translate(0, 0.006, 0.045),
  ];
}

function createWing(side: 1 | -1): BufferGeometry[] {
  return [
    dye(new SphereGeometry(1, 12, 8).scale(0.17, 0.025, 0.12), WING).translate(side * 0.15, 0, 0),
    dye(new SphereGeometry(1, 10, 6).scale(0.12, 0.018, 0.075), FEATHERS).translate(
      side * 0.25,
      0,
      -0.06,
    ),
  ];
}

/** Riquinho, a small green bird that finds everything funny. */
export function createBird(): Bird {
  const head = createPart(createHead(), [0, 0.13, 0.13]);
  const jaw = createPart(createJaw(), [0, 0.06, 0.17]);
  const left = createPart(createWing(1), [0.13, 0.05, 0]);
  const right = createPart(createWing(-1), [-0.13, 0.05, 0]);
  const object = new Group().add(createPart(createBody(), [0, 0, 0]), head, left, right);

  head.add(jaw);

  return {
    object,
    move(seconds, laugh) {
      const flap = Math.sin(seconds * FLAPS_PER_SECOND * Math.PI * 2) * FLAP + 0.2;
      const giggle = Math.abs(Math.sin(seconds * LAUGHS_PER_SECOND * Math.PI)) * laugh;

      left.rotation.z = flap;
      right.rotation.z = -flap;
      jaw.rotation.x = giggle * OPEN_BEAK;
      head.rotation.x = -laugh * HEAD_BACK + giggle * 0.2;
      object.rotation.set(-laugh * 0.35 + giggle * 0.12, 0, LEAN);
    },
  };
}
