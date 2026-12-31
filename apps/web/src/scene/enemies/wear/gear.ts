import type { EnemyAction, EnemyKind } from "@nelcota/game";
import {
  ConeGeometry,
  Group,
  IcosahedronGeometry,
  MathUtils,
  SphereGeometry,
  TorusGeometry,
  Vector3,
} from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

import { SMALLEST } from "../body/limbs";
import { createGiantEyes } from "./giant-eyes";
import { createPiece } from "./piece";

/** What a fruit carries that tells what it does, before it does anything. */
export interface Gear {
  readonly object: Group;
  /** The size goes from 0, still a fruit in its tree, to 1. */
  readonly show: (doing: EnemyAction["kind"], size: number, time: number, seconds: number) => void;
}

const SHIELD_PER_SECOND = 11;

/** In front of the body, and beside it when the arm rests. */
const RAISED = { x: 0.06, y: 0.55, z: 0.62, turn: 0, tilt: 0 } as const;
const LOWERED = { x: 0.72, y: 0.36, z: 0.12, turn: 1.25, tilt: 0.5 } as const;
const GUARDS: ReadonlySet<EnemyAction["kind"]> = new Set(["calm", "chase", "windup", "attack"]);

/** The plate is a piece of a shell this wide, seen from its middle to its edge, in radians. */
const PLATE = { radius: 0.62, reach: 0.82 } as const;

/** The shell of a big nut, with a rim of metal. */
function createShield(): Gear {
  const { radius, reach } = PLATE;
  const wide = Math.sin(reach) * radius;
  const deep = Math.cos(reach) * radius;
  const plate = new SphereGeometry(radius, 18, 8, 0, Math.PI * 2, 0, reach)
    .rotateX(Math.PI / 2)
    .translate(0, 0, -deep);
  const back = plate.clone().scale(1, 1, 0.55).translate(0, 0, -0.03);
  const rim = new TorusGeometry(wide, 0.055, 8, 24);
  const knob = new IcosahedronGeometry(0.13, 1).translate(0, 0, radius - deep);
  const object = new Group();

  object.add(
    createPiece(mergeGeometries([plate, back]), "#8f5f3f"),
    createPiece(
      mergeGeometries([rim, knob.toNonIndexed()].map((part) => part.toNonIndexed())),
      "#e2b65a",
    ),
  );
  object.scale.set(0.95, 1.12, 1);

  let raised = 1;

  return {
    object: new Group().add(object),
    show(doing, size, _, seconds) {
      raised = MathUtils.damp(raised, Number(GUARDS.has(doing)), SHIELD_PER_SECOND, seconds);
      object.position.set(
        MathUtils.lerp(LOWERED.x, RAISED.x, raised),
        MathUtils.lerp(LOWERED.y, RAISED.y, raised),
        MathUtils.lerp(LOWERED.z, RAISED.z, raised),
      );
      object.rotation.set(
        MathUtils.lerp(LOWERED.tilt, RAISED.tilt, raised),
        MathUtils.lerp(LOWERED.turn, RAISED.turn, raised),
        0,
      );
      object.scale.set(0.95, 1.12, 1).multiplyScalar(Math.max(size, SMALLEST));
    },
  };
}

/** Everything that only grows with the body. */
function createWorn(object: Group): Gear {
  return {
    object,
    show(_, size) {
      object.scale.setScalar(Math.max(size, SMALLEST));
    },
  };
}

/** Two bands and a helmet, as who rolls with the head on the ground needs. */
function createHelmet(): Gear {
  const shell = new SphereGeometry(0.41, 18, 8, 0, Math.PI * 2, 0, 1.3).translate(0, 0.76, 0);
  const brim = new TorusGeometry(0.395, 0.045, 8, 24).rotateX(Math.PI / 2).translate(0, 0.87, 0);
  const crest = new TorusGeometry(0.41, 0.055, 8, 16, Math.PI)
    .rotateY(Math.PI / 2)
    .translate(0, 0.78, 0);

  return createWorn(
    new Group().add(
      createPiece(shell, "#3f7fc4"),
      createPiece(mergeGeometries([brim, crest]), "#f4e3b0"),
    ),
  );
}

/** No spine grows closer than this to the middle of the face, in radians. */
const FREE_FACE = 0.95;

/** Around the body, in turns, and how high each ring of them is. */
const SPINE_RINGS = [
  { y: 0.42, count: 7, radius: 0.36, up: 0.1 },
  { y: 0.7, count: 7, radius: 0.33, up: 0.45 },
  { y: 0.95, count: 5, radius: 0.24, up: 0.85 },
] as const;

function createSpines(): Gear {
  const up = new Vector3(0, 1, 0);
  const spines = SPINE_RINGS.flatMap(({ y, count, radius, up: climb }, ring) =>
    Array.from({ length: count }, (_, index) => {
      const share = (index + (ring % 2) * 0.35 + 0.15) / (count - 0.35);
      const turn = MathUtils.lerp(FREE_FACE, Math.PI * 2 - FREE_FACE, share);
      const way = new Vector3(Math.sin(turn), climb, Math.cos(turn)).normalize();
      const spine = new ConeGeometry(0.06, 0.3, 6).translate(0, 0.12, 0);
      const object = new Group();

      object.quaternion.setFromUnitVectors(up, way);
      object.position.set(Math.sin(turn) * radius, y, Math.cos(turn) * radius);
      object.updateMatrix();

      return spine.applyMatrix4(object.matrix);
    }),
  );

  return createWorn(new Group().add(createPiece(mergeGeometries(spines), "#f3e9c8")));
}

const HEART_HEIGHT = 1.62;

/** A heart over its head, which everybody sees from far and knows who to hit first. */
function createHeart(): Gear {
  const lobes = [-1, 1].map((side) =>
    new SphereGeometry(0.13, 12, 8).scale(1, 1, 0.75).translate(side * 0.095, 0.06, 0),
  );
  const tip = new ConeGeometry(0.205, 0.3, 14)
    .rotateX(Math.PI)
    .scale(1, 1, 0.65)
    .translate(0, -0.125, 0);
  const heart = createPiece(mergeGeometries([...lobes, tip]), "#ff5f8a");
  const object = new Group().add(heart);

  return {
    object,
    show(doing, size, time) {
      const isMending = doing === "windup";
      const beat = 1 + Math.sin(time * (isMending ? 16 : 5)) * (isMending ? 0.22 : 0.08);

      heart.position.y = HEART_HEIGHT + Math.sin(time * 2.4) * 0.05;
      heart.rotation.y = Math.sin(time * 1.3) * 0.5;
      heart.scale.setScalar(Math.max(size, SMALLEST) * beat);
    },
  };
}

const MAKERS: Partial<Record<EnemyKind, () => Gear>> = {
  shieldCashew: createShield,
  rollerCashew: createHelmet,
  thornNut: createSpines,
  healerNut: createHeart,
  cajuBravo: createGiantEyes,
};

/** Null for who carries nothing. */
export function createGear(kind: EnemyKind): Gear | null {
  return MAKERS[kind]?.() ?? null;
}
