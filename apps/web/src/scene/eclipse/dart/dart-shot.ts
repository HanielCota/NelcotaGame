import { type ArrowKind, floorHeightAt } from "@nelcota/game";
import { Group, Mesh, PlaneGeometry } from "three";
import { mix, smoothstep, uniform, uv, vec2 } from "three/tsl";
import type { UniformNode } from "three/webgpu";

import { DRAW_ORDER } from "../../drawing/draw-order";
import { brushNoise, createGlowPaint, past } from "../../drawing/paint/brush";
import { paint } from "../../drawing/paint/paint";
import { type DrawnArrow, FLIGHT_HEIGHT, type FlyingArrow, tailShareOf } from "../../ice/ice-arrow";
import { ECLIPSE } from "../eclipse-paint";
import { createDartGemMaker } from "./dart-gem";

/** What the scepter throws with the common attack. */
export type DartKind = Extract<ArrowKind, "astralDart" | "strongDart">;

interface DartLook {
  size: number;
  /** The thin violet light that it leaves behind, in meters. */
  tail: { meters: number; width: number };
  hasRing: boolean;
}

export const DART_LOOKS: Record<DartKind, DartLook> = {
  astralDart: { size: 1.1, tail: { meters: 2.2, width: 0.42 }, hasRing: false },
  strongDart: { size: 1.75, tail: { meters: 3.4, width: 0.8 }, hasRing: true },
};

/** It passes along the scepter first, so it is seen when it leaves the black sun. */
const HIDDEN_SECONDS = 0.045;

const TURNS_PER_SECOND = 1.6;
const RING_TURNS_PER_SECOND = 2.4;
const RING_TILT = 0.35;

export function isDart(arrow: DrawnArrow): arrow is DrawnArrow & { kind: DartKind } {
  return Object.hasOwn(DART_LOOKS, arrow.kind);
}

/** One thin white line inside a violet light, which comes apart in little pieces. */
function createTail(shape: PlaneGeometry, age: UniformNode<"float", number>): Mesh {
  const place = uv(); // y goes from 0, at the dart, to 1, far behind
  const aside = place.x.sub(0.5).abs().mul(2);
  const width = place.y.oneMinus().mul(smoothstep(0, 0.12, place.y));
  const hair = brushNoise(vec2(place.x.mul(5), place.y.mul(3).sub(age.mul(8)))).sub(0.5);
  const inside = width.sub(aside).add(hair.mul(0.6).mul(place.y));
  const line = past(width.mul(0.24).sub(aside), 0);
  const specks = past(brushNoise(vec2(place.x.mul(11), place.y.mul(9).sub(age.mul(13)))), 0.86).mul(
    smoothstep(0.2, 0.5, place.y),
  );
  const violet = mix(paint(ECLIPSE.deep), paint(ECLIPSE.violet), past(inside, 0.3));
  const tail = new Mesh(
    shape,
    createGlowPaint({
      colorNode: mix(violet, paint(ECLIPSE.light), line.max(specks)),
      opacityNode: past(inside, 0)
        .mul(mix(0.85, 0.2, place.y))
        .max(line.mul(0.95))
        .max(specks.mul(place.y.oneMinus())),
    }),
  );

  tail.renderOrder = DRAW_ORDER.effect;

  return tail;
}

/** Prepares what every dart shares. */
export function createDartShotMaker(): () => FlyingArrow<DartKind> {
  const createGem = createDartGemMaker();
  const tailShape = new PlaneGeometry(1, 1).rotateX(-Math.PI / 2).translate(0, 0, -0.5);

  return () => {
    const age = uniform(0);
    const object = new Group();
    const { stone, ring } = createGem();
    const tail = createTail(tailShape, age);

    object.add(stone, ring, tail);

    return {
      object,
      show(dart) {
        const { kind, x, z, heading, stoppedSeconds } = dart;
        const seconds = Math.max(dart.seconds - HIDDEN_SECONDS, 0);
        const { size, tail: line, hasRing } = DART_LOOKS[kind];

        object.visible = seconds > 0;
        age.value = seconds;
        stone.visible = stoppedSeconds === null;
        stone.scale.setScalar(size);
        stone.rotation.z = seconds * TURNS_PER_SECOND * Math.PI * 2;
        ring.visible = hasRing && stone.visible;
        ring.scale.setScalar(size * (1 + 0.1 * Math.sin(seconds * 30)));
        ring.rotation.set(RING_TILT, 0, seconds * RING_TURNS_PER_SECOND * Math.PI * 2, "ZXY");
        tail.scale.set(line.width, 1, line.meters * tailShareOf({ ...dart, seconds }, line.meters));
        object.position.set(x, floorHeightAt({ x, z }) + FLIGHT_HEIGHT, z);
        object.rotation.y = heading;
      },
    };
  };
}
