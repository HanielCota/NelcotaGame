import { floorHeightAt, MOON_SEAL, placeOfShard, type Seal, STEP_SECONDS } from "@nelcota/game";
import { CircleGeometry, Group, Quaternion, RingGeometry, Vector3 } from "three";

import { sizeOf } from "../../enemies/enemy-looks";
import { Marks, MOST_MARKED } from "../../enemies/marks";
import type { ShownEnemy } from "../../enemies/stance";
import { FACING_CAMERA } from "../../view/camera";
import { ECLIPSE } from "../eclipse-paint";
import { createCorona, createDiamond, createFrame, createHalfDiamond } from "./seal-shapes";

/** From the ground to the middle of a shard, in meters. */
const SHARD_HEIGHT = 0.62;
const RING_HEIGHT = 0.1;
const BOB_METERS = 0.06;

/** Over the head, and over what tells that they are dizzy. */
const ABOVE_METERS = 0.95;
const BODY_METERS = 1.25;

/** It opens with a jump, and blinks before it is gone. */
const OPEN_SECONDS = 0.18;
const WARNS_SECONDS = 0.9;

/** The eclipse grows until it closes over itself, in an instant. */
const CLOSES_SECONDS = 0.12;

/** Only the bosses have four in each one. */
const MOST_SHARDS = MOST_MARKED + 12;

const AHEAD = new Vector3(0, 0, 1);
const LYING = new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), -Math.PI / 2);

export interface SealMarks {
  object: Group;
  show: (enemies: readonly ShownEnemy[], time: number) => void;
}

function moonSize({ steps }: Seal): number {
  const left = steps * STEP_SECONDS;
  const opened = Math.min((MOON_SEAL.seconds - left) / OPEN_SECONDS, 1);
  const blink = left < WARNS_SECONDS ? 0.8 + 0.2 * Math.sin(left * 24) : 1;

  return (1 + (1 - opened) * 0.9) * blink;
}

/** The layers of a shard, from behind to the front. */
function createShard(): Marks[] {
  return [
    new Marks(createDiamond(1.2), ECLIPSE.black, MOST_SHARDS),
    new Marks(createFrame(0.7), ECLIPSE.silver, MOST_SHARDS),
    new Marks(createDiamond(0.7), ECLIPSE.violet, MOST_SHARDS),
    new Marks(createHalfDiamond(0.7), ECLIPSE.pale, MOST_SHARDS),
    new Marks(createDiamond(0.27), ECLIPSE.black, MOST_SHARDS),
  ];
}

/** The shards around the feet of who has the seal of the moons, or the small eclipse that waits to break. */
export function createSealMarks(): SealMarks {
  const shard = createShard();
  const ring = new Marks(new RingGeometry(0.93, 1, 48), ECLIPSE.pale, MOST_MARKED);
  const corona = new Marks(createCorona(), ECLIPSE.pale, MOST_MARKED);
  const sun = new Marks(new CircleGeometry(0.27, 28), ECLIPSE.black, MOST_MARKED);
  const all = [ring, ...shard, corona, sun];
  const turn = new Quaternion();

  function putShard(enemy: ShownEnemy, side: number, size: number, time: number): void {
    const { x, z } = placeOfShard(enemy, side);
    const y =
      floorHeightAt({ x, z }) +
      enemy.height +
      SHARD_HEIGHT +
      Math.sin(time * 3.4 + side * 1.6) * BOB_METERS;

    // A little closer to the camera each time, so each one stays over the one before it.
    for (const [layer, marks] of shard.entries()) {
      marks.put([x, y + layer * 0.008, z + layer * 0.008], size, FACING_CAMERA);
    }
  }

  function putEclipse({ kind, x, z, height }: ShownEnemy, { steps }: Seal, time: number): void {
    const size = sizeOf(kind);
    const big = 0.85 + size * 0.15;
    const share = big * Math.min((steps * STEP_SECONDS) / CLOSES_SECONDS, 1);
    const y = floorHeightAt({ x, z }) + height + BODY_METERS * size + ABOVE_METERS * big;

    turn.setFromAxisAngle(AHEAD, time * 6).premultiply(FACING_CAMERA);
    corona.put([x, y, z], share * (1 + 0.1 * Math.sin(time * 30)), turn);
    sun.put([x, y + 0.01, z + 0.02], share, FACING_CAMERA);
  }

  function mark(enemy: ShownEnemy, seal: Seal, time: number): void {
    if (seal.kind === "eclipse") {
      putEclipse(enemy, seal, time);

      return;
    }

    const { x, z, height } = enemy;
    const size = moonSize(seal);
    const reach = placeOfShard(enemy, 0).z - z;

    // It stays when every shard is gone, because the fires still follow who has it.
    ring.put([x, floorHeightAt({ x, z }) + height + RING_HEIGHT, z], reach * size, LYING);

    for (const side of seal.shards) {
      putShard(enemy, side, size, time);
    }
  }

  return {
    object: new Group().add(...all.map(({ object }) => object)),
    show(enemies, time) {
      for (const marks of all) {
        marks.start();
      }

      for (const enemy of enemies) {
        if (enemy.seal !== null && enemy.action.kind !== "dying") {
          mark(enemy, enemy.seal, time);
        }
      }

      for (const marks of all) {
        marks.end();
      }
    },
  };
}
