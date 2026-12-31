import { floorHeightAt, type GroundPoint, JUDGEMENT, smoothstep as stepOf } from "@nelcota/game";
import { Group, InstancedMesh, Object3D, PlaneGeometry } from "three";
import { mix, smoothstep, uv } from "three/tsl";

import { createShiningPaint, type DaggerModel } from "../../characters/weapons/dagger";
import { DRAW_ORDER } from "../../drawing/draw-order";
import { createInstances, placeMatrix } from "../../drawing/instances";
import { createGlowPaint, past } from "../../drawing/paint/brush";
import { paint } from "../../drawing/paint/paint";
import { FACING_CAMERA } from "../../view/camera";
import { STORM } from "../storm-paint";

const GOLDEN_ANGLE = 2.39996;
const SIZE = 3;
const STUCK_HEIGHT = 0.75;

/** They hang in the sky, as if the time had stopped, and then all fall at once. */
const SKY_METERS = 7.5;
const HANGS_METERS = 1.6;
const FALLS_AT = 0.52;
const FALL_SECONDS = 0.11;
const STREAK = { wide: 0.3, tall: 5.5 } as const;

/** Another moment for each one, so they do not appear as a wall. */
const LATE_SECONDS = 0.1;
const GONE_SECONDS = 0.25;

export interface ShownJudgement {
  readonly target: GroundPoint;
  readonly seconds: number;
}

/** Where each dagger falls: as the seeds of a sunflower, so they fill the whole circle. */
export function daggerPlace(target: GroundPoint, dagger: number): GroundPoint {
  const away = Math.sqrt((dagger + 0.5) / JUDGEMENT.daggers) * JUDGEMENT.reach * 0.92;
  const angle = dagger * GOLDEN_ANGLE;

  return { x: target.x + Math.sin(angle) * away, z: target.z + Math.cos(angle) * away };
}

/** From 0, in the sky, to 1, in the ground. */
function fallenOf(seconds: number, late: number): number {
  return Math.min(Math.max((seconds - FALLS_AT - late) / FALL_SECONDS, 0), 1);
}

function createStreaks(count: number): InstancedMesh {
  const place = uv();
  const inside = place.y.oneMinus().sub(place.x.sub(0.5).abs().mul(2));
  const streaks = new InstancedMesh(
    new PlaneGeometry(STREAK.wide, STREAK.tall)
      .translate(0, STREAK.tall / 2, 0)
      .applyQuaternion(FACING_CAMERA),
    createGlowPaint({
      colorNode: mix(paint(STORM.gold), paint(STORM.white), past(inside, 0.4)),
      opacityNode: past(inside, 0)
        .mul(smoothstep(1, 0.4, place.y))
        .mul(0.85),
    }),
    count,
  );

  streaks.renderOrder = DRAW_ORDER.effect;
  streaks.frustumCulled = false;

  return streaks;
}

/** Thirty daggers that hang over a place and fall around whoever is there. */
export function createFallingDaggers({ geometry, map }: DaggerModel): {
  object: Group;
  show: (judgement: ShownJudgement) => void;
} {
  const { daggers: count, burstsAt } = JUDGEMENT;
  const places = Array.from({ length: count }, () => placeMatrix({ x: 0, z: 0 }));
  const daggers = createInstances({ geometry, material: createShiningPaint(map) }, places);
  const streaks = createStreaks(count);
  const each = new Object3D();

  daggers.frustumCulled = false;

  return {
    object: new Group().add(daggers, streaks),
    show({ target, seconds }) {
      const gone = stepOf(seconds, burstsAt, burstsAt + GONE_SECONDS);

      for (let dagger = 0; dagger < count; dagger += 1) {
        const late = ((dagger * 0.618) % 1) * LATE_SECONDS;
        const fallen = fallenOf(seconds, late);
        const born = stepOf(seconds, late, late + 0.2);
        const hanging = SKY_METERS - Math.min(seconds, FALLS_AT) * HANGS_METERS;
        const place = daggerPlace(target, dagger);
        const ground = floorHeightAt(place);

        each.position.set(place.x, ground + STUCK_HEIGHT + hanging * (1 - fallen), place.z);
        // The point down, and a little to a side.
        each.rotation.set(Math.PI + Math.sin(dagger) * 0.3, dagger, Math.cos(dagger) * 0.3);
        each.scale.setScalar(Math.max(SIZE * born * (1 - gone), 0.0001));
        each.updateMatrix();
        daggers.setMatrixAt(dagger, each.matrix);

        each.rotation.set(0, 0, 0);
        each.scale.setScalar(fallen > 0 && fallen < 1 ? 1 : 0.0001);
        each.updateMatrix();
        streaks.setMatrixAt(dagger, each.matrix);
      }

      daggers.instanceMatrix.needsUpdate = true;
      streaks.instanceMatrix.needsUpdate = true;
    },
  };
}
