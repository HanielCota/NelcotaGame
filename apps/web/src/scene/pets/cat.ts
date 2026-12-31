import {
  type BufferGeometry,
  CapsuleGeometry,
  CatmullRomCurve3,
  ConeGeometry,
  Group,
  SphereGeometry,
  TubeGeometry,
} from "three";

import { dye } from "../drawing/shapes/dye";
import type { CatLook } from "./cat-looks";
import { createPart } from "./pet-part";

const INK = "#1d1418";
const BLACK = "#37323f";

const STRIDES_PER_SECOND = 3;
const STRIDE = 0.75;

/** Into the circle. */
const LEAN = -0.12;

const LEG_METERS = 0.26;
const HIPS = { x: 0.085, y: 0.3, front: 0.2, back: -0.2 } as const;

export interface Cat {
  readonly object: Group;
  /** Runs on the ground, and stretches in the air. The leap goes from 0 to 1. It looks to +Z. */
  move: (seconds: number, leap: number) => void;
}

function createHead({ face, muzzle, nose, insideEars, eyes }: CatLook): BufferGeometry[] {
  const pairs = [-1, 1].flatMap((side) => [
    dye(new ConeGeometry(0.066, 0.13, 8).scale(1, 1, 0.6), BLACK)
      .rotateZ(-side * 0.25)
      .translate(side * 0.1, 0.2, 0),
    dye(new ConeGeometry(0.036, 0.085, 8).scale(1, 1, 0.4), insideEars)
      .rotateZ(-side * 0.25)
      .translate(side * 0.097, 0.19, 0.03),
    dye(new SphereGeometry(0.044, 10, 8).scale(1, 1.15, 0.5), eyes)
      .rotateX(-0.35)
      .rotateY(side * 0.45)
      .translate(side * 0.082, 0.115, 0.14),
    dye(new SphereGeometry(0.025, 8, 6).scale(0.8, 1.5, 0.5), INK)
      .rotateX(-0.35)
      .rotateY(side * 0.45)
      .translate(side * 0.089, 0.122, 0.157),
    dye(new SphereGeometry(0.045, 10, 8).scale(1, 0.75, 0.8), muzzle).translate(
      side * 0.03,
      0.005,
      0.155,
    ),
  ]);

  return [
    dye(new SphereGeometry(0.165, 24, 18).scale(1.08, 0.95, 1), face).translate(0, 0.06, 0),
    dye(new SphereGeometry(0.018, 8, 6).scale(1.2, 0.8, 0.8), nose).translate(0, 0.036, 0.19),
    ...pairs,
  ];
}

function createTail({ tail }: CatLook): BufferGeometry[] {
  const curve = new CatmullRomCurve3([...tail]);
  const { x, y, z } = curve.getPoint(1);

  return [
    dye(new TubeGeometry(curve, 16, 0.034, 8), BLACK),
    dye(new SphereGeometry(0.037, 8, 6), BLACK).translate(x, y, z),
  ];
}

function createLeg({ paws }: CatLook, tone: string, x: number, z: number): Group {
  const leg = dye(new CapsuleGeometry(0.043, LEG_METERS - 0.086, 4, 9), tone).translate(
    0,
    -LEG_METERS / 2,
    0,
  );
  const paw = dye(new SphereGeometry(0.052, 10, 8).scale(1, 0.7, 1.25), paws).translate(
    0,
    -LEG_METERS,
    0.02,
  );

  return createPart([leg, paw], [x, HIPS.y, z]);
}

/** One of the cats of Gui and Haniel, who never catch anything. */
export function createCat(look: CatLook): Cat {
  const coat = dye(new SphereGeometry(0.16, 26, 20).scale(1, 1, 1.95), look.coat);
  const body = createPart([coat], [0, 0.36, 0]);
  const head = createPart(createHead(look), [0, 0.46, 0.32]);
  const tail = createPart(createTail(look), [0, 0.42, -0.28]);
  const front = [-HIPS.x, HIPS.x].map((x) => createLeg(look, look.frontLegs, x, HIPS.front));
  const back = [-HIPS.x, HIPS.x].map((x) => createLeg(look, BLACK, x, HIPS.back));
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
      object.rotation.set(Math.sin(stride + 1) * 0.07 * run - leap * 0.6, 0, LEAN);
      head.rotation.x = -0.3 - leap * 0.15; // the eyes never leave the bird
      tail.rotation.set(-0.5 * run, 0, Math.sin(seconds * 5) * 0.3);
    },
  };
}
