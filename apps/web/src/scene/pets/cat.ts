import {
  type BufferGeometry,
  CapsuleGeometry,
  CatmullRomCurve3,
  ConeGeometry,
  Group,
  SphereGeometry,
  TubeGeometry,
  Vector3,
} from "three";

import { dye } from "../drawing/dye";
import { createPart } from "./pet-part";

const WHITE = "#fff6e6";
const ORANGE = "#ee8a2c";
const BLACK = "#4a3a40";
const PINK = "#f48fa0";
const EYES = "#5fbf3f";
const INK = "#2b1a18";

const STRIDES_PER_SECOND = 3;
const STRIDE = 0.75;

const LEG_METERS = 0.26;
const HIPS = { x: 0.085, y: 0.3, front: 0.2, back: -0.2 } as const;

export interface Cat {
  readonly object: Group;
  /** Runs on the ground, and stretches in the air. The leap goes from 0 to 1. It looks to +Z. */
  move: (seconds: number, leap: number) => void;
}

/** Three colors, as almost only the coats of females have. */
function coatOf({ x, y, z }: Vector3): string {
  if (y < -0.03) {
    return WHITE;
  }

  if (z > 0.02 && z < 0.2 && x > -0.06) {
    return ORANGE;
  }

  return z < -0.06 && x < 0.08 ? BLACK : WHITE;
}

function createHead(): BufferGeometry[] {
  const pairs = [-1, 1].flatMap((side) => {
    const patch = side === 1 ? ORANGE : BLACK;

    return [
      dye(new ConeGeometry(0.066, 0.13, 8).scale(1, 1, 0.6), patch)
        .rotateZ(-side * 0.25)
        .translate(side * 0.1, 0.2, 0),
      dye(new ConeGeometry(0.036, 0.085, 8).scale(1, 1, 0.4), PINK)
        .rotateZ(-side * 0.25)
        .translate(side * 0.097, 0.19, 0.03),
      dye(new SphereGeometry(0.044, 10, 8).scale(1, 1.15, 0.5), EYES)
        .rotateX(-0.35)
        .rotateY(side * 0.45)
        .translate(side * 0.082, 0.115, 0.14),
      dye(new SphereGeometry(0.025, 8, 6).scale(0.8, 1.5, 0.5), INK)
        .rotateX(-0.35)
        .rotateY(side * 0.45)
        .translate(side * 0.089, 0.122, 0.157),
      dye(new SphereGeometry(0.045, 10, 8).scale(1, 0.75, 0.8), WHITE).translate(
        side * 0.03,
        0.005,
        0.155,
      ),
    ];
  });

  return [
    dye(new SphereGeometry(0.165, 24, 18).scale(1.08, 0.95, 1), ({ x, y }) => {
      if (y < 0.03 || Math.abs(x) < 0.035) {
        return WHITE;
      }

      return x > 0 ? ORANGE : BLACK;
    }).translate(0, 0.06, 0),
    dye(new SphereGeometry(0.018, 8, 6).scale(1.2, 0.8, 0.8), PINK).translate(0, 0.036, 0.19),
    ...pairs,
  ];
}

function createTail(): BufferGeometry[] {
  const curve = new CatmullRomCurve3([
    new Vector3(0, 0, 0),
    new Vector3(0, 0.1, -0.12),
    new Vector3(0, 0.27, -0.17),
    new Vector3(0, 0.42, -0.12),
  ]);
  const tone = ({ y }: Vector3): string => (y > 0.24 ? BLACK : ORANGE);

  return [
    dye(new TubeGeometry(curve, 14, 0.032, 8), tone),
    dye(new SphereGeometry(0.034, 8, 6), BLACK).translate(0, 0.42, -0.12),
  ];
}

function createLeg(x: number, z: number): Group {
  const leg = dye(new CapsuleGeometry(0.043, LEG_METERS - 0.086, 4, 9), WHITE).translate(
    0,
    -LEG_METERS / 2,
    0,
  );
  const paw = dye(new SphereGeometry(0.052, 10, 8).scale(1, 0.7, 1.25), WHITE).translate(
    0,
    -LEG_METERS,
    0.02,
  );

  return createPart([leg, paw], [x, HIPS.y, z]);
}

/** The cat of Gui and Haniel, who has never caught anything. */
export function createCat(): Cat {
  const coat = dye(new SphereGeometry(0.16, 26, 20).scale(1, 1, 1.95), coatOf);
  const body = createPart([coat], [0, 0.36, 0]);
  const head = createPart(createHead(), [0, 0.46, 0.32]);
  const tail = createPart(createTail(), [0, 0.42, -0.28]);
  const front = [createLeg(HIPS.x, HIPS.front), createLeg(-HIPS.x, HIPS.front)];
  const back = [createLeg(HIPS.x, HIPS.back), createLeg(-HIPS.x, HIPS.back)];
  const object = new Group().add(body, head, tail, ...front, ...back);

  return {
    object,
    move(seconds, leap) {
      const stride = seconds * STRIDES_PER_SECOND * Math.PI * 2;
      const run = 1 - leap;

      // In a gallop the two legs of a pair move almost together.
      front.forEach((leg, index) => {
        leg.rotation.x = Math.sin(stride + index * 0.5) * STRIDE * run - leap * 2.2;
      });
      back.forEach((leg, index) => {
        leg.rotation.x = Math.sin(stride + 2.4 + index * 0.5) * STRIDE * run + leap * 0.9;
      });
      object.rotation.x = Math.sin(stride + 1) * 0.07 * run - leap * 0.6;
      head.rotation.x = -0.3 - leap * 0.15; // her eyes never leave him
      tail.rotation.set(-0.5 * run, 0, Math.sin(seconds * 5) * 0.3);
    },
  };
}
