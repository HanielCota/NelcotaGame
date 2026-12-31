import {
  COLLAPSE,
  CRUSH,
  floorHeightAt,
  type GroundPoint,
  lerp,
  smoothstep as stepOf,
} from "@nelcota/game";
import { Group, type InstancedMesh, Object3D } from "three";
import { float, mix, rotate, smoothstep, step, uniform } from "three/tsl";
import type { UniformNode } from "three/webgpu";

import type { Pose } from "../../characters/pose";
import { brushNoise, createGlowPaint, past, ring } from "../../drawing/paint/brush";
import { paint } from "../../drawing/paint/paint";
import {
  drawArms,
  drawFourStar,
  drawGlyphs,
  ECLIPSE,
  paintOver,
  pastArm,
} from "../../eclipse/eclipse-paint";
import { createGroundDisc, discSpot, type GroundDisc } from "../../eclipse/ground-disc";
import type { StrikeEffect } from "../../strikes/strike-effect";
import { createBlackHole } from "../black-hole";
import { createRocks } from "../rocks";

/** The drawing goes a little past the circle. */
const PAST_THE_REACH = 1.04;

/** The circle is drawn before anybody leaves the ground. */
const DRAWS = { from: 0.14, to: COLLAPSE.liftsAt } as const;

const ROCKS = 54;
const NEAREST_METERS = 1.6;
const GOLDEN_TURN = 2.399_96;

/** The star that died over his wand. */
const HOLE = { height: 4.3, meters: 1.75 } as const;

/** What happens in this instant of the great skill. */
interface LiftMoment {
  /** From 0 to 1, how much of the circle is drawn. */
  drawn: number;
  /** From 0 to 1, how high everything is. */
  risen: number;
  /** From 0 to 1, how close everything is to the place that he chose. */
  fallen: number;
  target: GroundPoint;
  seconds: number;
}

/** Null when nobody calls it. */
export function liftMomentOf({ action, actionSeconds: now }: Pose): LiftMoment | null {
  const { liftsAt, risesFor, closesAt } = COLLAPSE;

  if (action.kind === "collapse") {
    return {
      drawn: stepOf(now, DRAWS.from, DRAWS.to),
      risen: stepOf(now, liftsAt, liftsAt + risesFor),
      fallen: 0,
      target: action.target,
      seconds: now,
    };
  }

  if (action.kind === "crush" && now < CRUSH.landsAt) {
    return {
      drawn: 1,
      risen: 1,
      fallen: (now / CRUSH.landsAt) ** 2,
      target: action.target,
      seconds: closesAt + now,
    };
  }

  return null;
}

/** The great circle of the academy, with the signs of the sky around it. */
function createCircle(
  age: UniformNode<"float", number>,
  drawn: UniformNode<"float", number>,
  left: UniformNode<"float", number>,
): GroundDisc {
  const spot = discSpot.mul(PAST_THE_REACH);
  const far = spot.length();
  const turned = rotate(spot, age.mul(0.22));
  const signs = drawGlyphs(turned, { count: 48, radius: 0.9, size: 0.03 });
  const inner = drawGlyphs(rotate(spot, age.mul(-0.4)), { count: 20, radius: 0.47, size: 0.026 });
  const lines = ring(far, float(0.985), float(0.012))
    .max(ring(far, float(0.83), float(0.006)))
    .max(ring(far, float(0.55), float(0.006)))
    .max(ring(far, float(0.39), float(0.005)));
  const star = drawFourStar(turned, 0.83);
  const other = drawFourStar(rotate(spot, age.mul(0.22).add(Math.PI / 4)), 0.83);
  const figure = past(star, 0)
    .sub(past(star, 0.018))
    .add(past(other, 0).sub(past(other, 0.018)));
  const arms = pastArm(drawArms(spot, { arms: 7, twist: 1, turned: age.mul(0.8) }), 0.8)
    .mul(smoothstep(0.82, 0.6, far))
    .mul(smoothstep(0.08, 0.2, far));
  const clouds = brushNoise(rotate(spot, age.mul(0.15)).mul(4));
  const sky = {
    color: mix(paint(ECLIPSE.black), paint(ECLIPSE.deep), smoothstep(0.5, 1, clouds)),
    opacity: step(far, 0.985).mul(smoothstep(0, 1, far).mul(0.25).add(0.4)),
  };
  const dim = paintOver(sky, paint(ECLIPSE.violet), arms.mul(0.7));
  const violet = paintOver(dim, paint(ECLIPSE.pale), figure.max(inner).clamp(0, 1).mul(0.9));
  const { color, opacity } = paintOver(violet, paint(ECLIPSE.light), lines.max(signs));
  // The light runs from his feet to the border.
  const edge = ring(far, drawn, float(0.02)).mul(step(drawn, 0.99));
  const lit = paintOver(
    { color, opacity: opacity.mul(step(far, drawn)) },
    paint(ECLIPSE.light),
    edge,
  );

  return createGroundDisc(
    createGlowPaint({ colorNode: lit.color, opacityNode: lit.opacity.mul(left) }),
    COLLAPSE.reach * PAST_THE_REACH,
  );
}

/** The stones of the whole circle: they rise, wait in the air, and fall on the same place. */
function moveRocks(
  rocks: InstancedMesh,
  each: Object3D,
  { x, z }: GroundPoint,
  { risen, fallen, target, seconds }: LiftMoment,
): void {
  for (let index = 0; index < ROCKS; index += 1) {
    const chance = (index * 0.618) % 1;
    const share = Math.sqrt((index + 0.5) / ROCKS);
    const away = NEAREST_METERS + (COLLAPSE.reach - NEAREST_METERS) * share;
    const angle = index * GOLDEN_TURN + seconds * 0.12 * risen;
    const place = { x: x + Math.sin(angle) * away, z: z + Math.cos(angle) * away };
    const high = (0.7 + chance * 3.1) * risen + Math.sin(seconds * 3 + index) * 0.12 * risen;
    const now = { x: lerp(place.x, target.x, fallen), z: lerp(place.z, target.z, fallen) };

    each.position.set(now.x, floorHeightAt(now) + high * (1 - fallen), now.z);
    each.rotation.set(seconds * (0.6 + chance), seconds * 0.9 + index, index);
    each.scale.setScalar((0.1 + chance ** 3 * 0.42) * Math.min(risen * 5, 1) + 0.0001);
    each.updateMatrix();
    rocks.setMatrixAt(index, each.matrix);
  }

  rocks.instanceMatrix.needsUpdate = true;
}

/** Everything around him loses its weight, until he closes the hand. */
export function createWorldLift(): StrikeEffect {
  const age = uniform(0);
  const drawn = uniform(0);
  const left = uniform(1);
  const circle = createCircle(age, drawn, left);
  const rocks = createRocks(ROCKS);
  const hole = createBlackHole();
  const object = new Group().add(circle.object, rocks, hole.object);
  const each = new Object3D();

  return {
    object,
    show(pose) {
      const moment = liftMomentOf(pose);

      object.visible = moment !== null;

      if (moment === null) {
        return;
      }

      const { risen, fallen, target, seconds } = moment;
      const place = { x: lerp(pose.x, target.x, fallen), z: lerp(pose.z, target.z, fallen) };

      age.value = seconds;
      drawn.value = moment.drawn;
      left.value = 1 - fallen;
      circle.lay(pose);
      moveRocks(rocks, each, pose, moment);
      hole.age.value = seconds * 1.6;
      hole.resize(HOLE.meters * stepOf(risen, 0, 1) * (1 - fallen * 0.55));
      hole.object.position.set(
        place.x,
        floorHeightAt(place) + lerp(HOLE.height, 0.4, fallen),
        place.z,
      );
    },
  };
}
