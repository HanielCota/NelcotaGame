import { type ArrowKind, ARROWS } from "@nelcota/game";
import { Group, Mesh, PlaneGeometry, Vector3 } from "three";
import { atan, mix, positionGeometry, smoothstep, uniform, uv, vec2 } from "three/tsl";
import type { MeshBasicNodeMaterial, UniformNode } from "three/webgpu";

import { DRAW_ORDER } from "../drawing/draw-order";
import { brushNoise, createGlowPaint, onCircle, past } from "../drawing/paint/brush";
import { paint } from "../drawing/paint/paint";
import { flownWay } from "../eclipse/orb/flown-way";
import { leadLeft } from "../eclipse/orb/orb-births";
import type { SpellDrawing } from "../eclipse/orb/spell-flights";
import type { DrawnArrow } from "../ice/ice-arrow";
import { FACING_CAMERA } from "../view/camera";
import { BONFIRE } from "./bonfire-paint";

/** What the staff throws with the common attack. */
export type SparkKind = Extract<ArrowKind, "spark" | "strongSpark">;

interface SparkLook {
  size: number;
  /** The embers that it leaves behind, in meters. */
  tail: { meters: number; width: number };
}

const ORB_ARMS = 3;

export const SPARK_LOOKS: Record<SparkKind, SparkLook> = {
  spark: { size: 0.5, tail: { meters: 2, width: 0.42 } },
  strongSpark: { size: 0.85, tail: { meters: 3.2, width: 0.8 } },
};

export function isSpark(arrow: DrawnArrow): arrow is DrawnArrow & { kind: SparkKind } {
  return Object.hasOwn(SPARK_LOOKS, arrow.kind);
}

/** A ball of fire that turns into itself as a spiral, with a white heart. */
function createOrbPaint(
  age: UniformNode<"float", number>,
  seed: UniformNode<"float", number>,
): MeshBasicNodeMaterial {
  const spot = positionGeometry.xy;
  const far = spot.length();
  const angle = atan(spot.x, spot.y);
  const turned = angle.sub(far.mul(2.6)).add(age.mul(7)).add(seed);
  const arms = turned.mul(ORB_ARMS).cos().mul(0.5).add(0.5);
  const torn = brushNoise(
    onCircle(turned)
      .mul(2.4)
      .add(vec2(far.mul(2), seed)),
  );
  const heat = arms.mul(0.24).add(torn.mul(0.3)).add(0.42).sub(far);
  const inner = heat.add(arms.sub(0.5).mul(0.22));
  const warm = mix(
    mix(paint(BONFIRE.red), paint(BONFIRE.orange), past(inner, 0.07)),
    paint(BONFIRE.gold),
    past(inner, 0.24),
  );

  return createGlowPaint({
    colorNode: mix(warm, paint(BONFIRE.white), past(heat, 0.46)),
    opacityNode: past(heat, 0),
  });
}

/** A torn tongue of fire that ends in loose embers. */
function createTail(shape: PlaneGeometry, age: UniformNode<"float", number>): Mesh {
  const place = uv(); // y goes from 0, at the spark, to 1, far behind
  const aside = place.x.sub(0.5).abs().mul(2);
  const torn = brushNoise(vec2(place.x.mul(4), place.y.mul(3).sub(age.mul(9)))).sub(0.5);
  const heat = place.y
    .oneMinus()
    .sub(aside)
    .add(torn.mul(0.9).mul(place.y.add(0.2)));
  const embers = past(brushNoise(vec2(place.x.mul(9), place.y.mul(8).sub(age.mul(11)))), 0.82).mul(
    smoothstep(1, 0.7, place.y.max(aside)),
  );
  const warm = mix(paint(BONFIRE.orange), paint(BONFIRE.gold), past(heat, 0.25));
  const tail = new Mesh(
    shape,
    createGlowPaint({
      colorNode: mix(warm, paint(BONFIRE.white), past(heat, 0.55)),
      opacityNode: past(heat, 0)
        .mul(mix(0.95, 0.45, place.y))
        .max(embers.mul(0.9)),
    }),
  );

  tail.renderOrder = DRAW_ORDER.effect;

  return tail;
}

/** Prepares the shape that every spark shares. */
export function createSparkShotMaker(): () => SpellDrawing<SparkKind> {
  const tailShape = new PlaneGeometry(1, 1).rotateX(-Math.PI / 2).translate(0, 0, -0.5);

  return () => {
    const age = uniform(0);
    const seed = uniform(0);
    const orb = new Mesh(new PlaneGeometry(2, 2), createOrbPaint(age, seed));
    const tail = createTail(tailShape, age);
    const object = new Group().add(orb, tail);
    const way = new Vector3();

    orb.renderOrder = DRAW_ORDER.front;
    orb.quaternion.copy(FACING_CAMERA);
    tail.rotation.order = "YXZ"; // it looks to its way, and then up or down

    return {
      object,
      show(spark) {
        const { arrow, birth, place } = spark;
        const { kind, heading, seconds, stoppedSeconds } = arrow;
        const { size, tail: line } = SPARK_LOOKS[kind];
        const flown = flownWay(spark, line.meters, way).length();
        const lost = (stoppedSeconds ?? 0) * ARROWS[kind].metersPerSecond;
        const turn = flown > 0 ? Math.atan2(way.x, way.z) : heading;

        age.value = seconds;
        seed.value = birth.bornAt * 40;
        orb.visible = stoppedSeconds === null;
        orb.scale.setScalar(size);
        tail.scale.set(line.width, 1, Math.max(flown - lost, 0.001));
        tail.rotation.set(-Math.atan2(way.y, Math.hypot(way.x, way.z)), turn, 0);
        object.position.copy(place).addScaledVector(birth.lead, leadLeft(seconds - birth.bornAt));
      },
    };
  };
}
