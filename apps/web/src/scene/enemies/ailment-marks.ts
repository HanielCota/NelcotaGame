import { ENEMIES, floorHeightAt, isBleeding } from "@nelcota/game";
import {
  type BufferGeometry,
  DynamicDrawUsage,
  Group,
  InstancedMesh,
  MeshBasicMaterial,
  Object3D,
  Quaternion,
  Shape,
  ShapeGeometry,
  SphereGeometry,
} from "three";

import { DRAW_ORDER } from "../drawing/draw-order";
import { FACING_CAMERA } from "../view/camera";
import { sizeOf } from "./enemy-looks";
import type { ShownEnemy } from "./stance";

const MOST_MARKED = 26; // everybody that the camera may see at once
const DROPS = 4;
const STARS = 3;

/** How tall a fruit is, in meters. */
const BODY_METERS = 1.25;

const FALL_SECONDS = 0.75;
const STAR_TURNS_PER_SECOND = 0.8;

const UPRIGHT = new Quaternion();

/** A drop that falls with its point up. */
function createDrop(): BufferGeometry {
  const drop = new SphereGeometry(0.075, 8, 8);
  const places = drop.getAttribute("position");

  for (let corner = 0; corner < places.count; corner += 1) {
    const high = Math.max(places.getY(corner), 0);
    const thin = 1 - high / 0.085;

    places.setXYZ(
      corner,
      places.getX(corner) * thin,
      places.getY(corner) + high * 1.4,
      places.getZ(corner) * thin,
    );
  }

  return drop;
}

function createStar(): BufferGeometry {
  const shape = new Shape();

  for (let point = 0; point < 10; point += 1) {
    const reach = point % 2 === 0 ? 0.17 : 0.075;
    const angle = (point / 10) * Math.PI * 2;
    const place = [Math.sin(angle) * reach, Math.cos(angle) * reach] as const;

    if (point === 0) {
      shape.moveTo(...place);
      continue;
    }

    shape.lineTo(...place);
  }

  return new ShapeGeometry(shape);
}

/** Copies of one shape, placed again in every picture. */
class Marks {
  readonly object: InstancedMesh;
  private readonly each = new Object3D();
  private used = 0;

  constructor(shape: BufferGeometry, color: string, count: number) {
    this.object = new InstancedMesh(shape, new MeshBasicMaterial({ color }), count);
    this.object.instanceMatrix.setUsage(DynamicDrawUsage);
    this.object.frustumCulled = false; // they go wherever the enemies go
    this.object.renderOrder = DRAW_ORDER.mark;
  }

  start(): void {
    this.used = 0;
  }

  put([x, y, z]: readonly [number, number, number], size: number, turn: Quaternion): void {
    if (this.used >= this.object.instanceMatrix.count) {
      return;
    }

    this.each.position.set(x, y, z);
    this.each.quaternion.copy(turn);
    this.each.scale.setScalar(Math.max(size, 0.001));
    this.each.updateMatrix();
    this.object.setMatrixAt(this.used, this.each.matrix);
    this.used += 1;
  }

  end(): void {
    this.object.count = this.used;
    this.object.instanceMatrix.needsUpdate = true;
  }
}

export interface AilmentMarks {
  object: Group;
  show: (enemies: readonly ShownEnemy[], time: number) => void;
}

/** What tells that an enemy bleeds, with drops, or that its head turns, with stars. */
export function createAilmentMarks(): AilmentMarks {
  const drops = new Marks(createDrop(), "#e0193f", MOST_MARKED * DROPS);
  const stars = new Marks(createStar(), "#ffd23d", MOST_MARKED * STARS);
  const object = new Group().add(drops.object, stars.object);

  function drip({ kind, x, z, height }: ShownEnemy, time: number): void {
    const size = sizeOf(kind);
    const top = floorHeightAt({ x, z }) + height + BODY_METERS * size * 0.72;

    for (let drop = 0; drop < DROPS; drop += 1) {
      const fallen = (time / FALL_SECONDS + drop / DROPS) % 1;
      const angle = drop * 2.4 + Math.floor(time / FALL_SECONDS + drop / DROPS) * 1.7;
      const aside = ENEMIES[kind].radius * 1.02;

      drops.put(
        [
          x + Math.sin(angle) * aside,
          top - fallen ** 2 * BODY_METERS * size * 0.66,
          z + Math.cos(angle) * aside,
        ],
        Math.sin(Math.PI * Math.min(fallen * 1.1, 1)) * (0.8 + size * 0.35),
        UPRIGHT,
      );
    }
  }

  function spin({ kind, x, z, height }: ShownEnemy, time: number): void {
    const size = sizeOf(kind);
    const y = floorHeightAt({ x, z }) + height + BODY_METERS * size + 0.25;

    for (let star = 0; star < STARS; star += 1) {
      const angle = (time * STAR_TURNS_PER_SECOND + star / STARS) * Math.PI * 2;

      stars.put(
        [x + Math.sin(angle) * 0.42 * size, y, z + Math.cos(angle) * 0.42 * size],
        size,
        FACING_CAMERA,
      );
    }
  }

  return {
    object,
    show(enemies, time) {
      drops.start();
      stars.start();

      for (const enemy of enemies) {
        if (isBleeding(enemy) && enemy.action.kind !== "dying") {
          drip(enemy, time);
        }

        if (enemy.action.kind === "dizzy") {
          spin(enemy, time);
        }
      }

      drops.end();
      stars.end();
    },
  };
}
