import { type ArrowKind, floorHeightAt, smoothstep as stepOf, STEP_SECONDS } from "@nelcota/game";
import { Group, Mesh, PlaneGeometry } from "three";
import { mix, smoothstep, uniform, uv, vec2 } from "three/tsl";
import type { UniformNode } from "three/webgpu";

import { DRAW_ORDER } from "../drawing/draw-order";
import { brushNoise, createGlowPaint, past } from "../drawing/paint/brush";
import { paint } from "../drawing/paint/paint";
import { type DrawnArrow, FLIGHT_HEIGHT, type FlyingArrow, tailShareOf } from "../ice/ice-arrow";
import { ECLIPSE } from "./eclipse-paint";
import { createStarGem } from "./star-gem";

/** What the eclipse mage throws. */
export type StarKind = Extract<ArrowKind, "astralDart" | "starCrystal">;

interface StarLook {
  size: number;
  /** The silver line that it leaves behind, in meters. */
  tail: { meters: number; width: number };
  turnsPerSecond: number;
  /** How much higher than its way it is born. */
  bornAbove: number;
}

export const STAR_LOOKS: Record<StarKind, StarLook> = {
  astralDart: {
    size: 1.05,
    tail: { meters: 2.3, width: 0.46 },
    turnsPerSecond: 3.2,
    bornAbove: 0.25,
  },
  // They come from behind the shoulders.
  starCrystal: {
    size: 1.15,
    tail: { meters: 3.4, width: 0.5 },
    turnsPerSecond: 1.6,
    bornAbove: 1,
  },
};

const COMES_DOWN_SECONDS = 0.16;

export function isStar(arrow: DrawnArrow): arrow is DrawnArrow & { kind: StarKind } {
  return Object.hasOwn(STAR_LOOKS, arrow.kind);
}

/** One thin silver line inside a violet light. */
function createTail(shape: PlaneGeometry, age: UniformNode<"float", number>): Mesh {
  const place = uv(); // y goes from 0, at the gem, to 1, far behind
  const aside = place.x.sub(0.5).abs().mul(2);
  const width = place.y.oneMinus().mul(smoothstep(0, 0.12, place.y));
  const hair = brushNoise(vec2(place.x.mul(4), place.y.mul(3).sub(age.mul(8)))).sub(0.5);
  const inside = width.sub(aside).add(hair.mul(0.5).mul(place.y));
  const line = past(width.mul(0.26).sub(aside), 0);
  const violet = mix(paint(ECLIPSE.deep), paint(ECLIPSE.violet), past(inside, 0.3));
  const tail = new Mesh(
    shape,
    createGlowPaint({
      colorNode: mix(violet, paint(ECLIPSE.light), line),
      opacityNode: past(inside, 0)
        .mul(mix(0.75, 0.25, place.y))
        .max(line.mul(0.95)),
    }),
  );

  tail.renderOrder = DRAW_ORDER.effect;

  return tail;
}

/** Prepares what every dart and every crystal share. */
export function createStarShotMaker(): () => FlyingArrow<StarKind> {
  const gems = createStarGem();
  const tailShape = new PlaneGeometry(1, 1).rotateX(-Math.PI / 2).translate(0, 0, -0.5);

  return () => {
    const age = uniform(0);
    const object = new Group();
    const gem = gems.clone();
    const tail = createTail(tailShape, age);

    object.add(gem, tail);

    return {
      object,
      show(star) {
        const { kind, x, z, heading, seconds, stoppedSeconds } = star;
        const { size, tail: line, turnsPerSecond, bornAbove } = STAR_LOOKS[kind];
        const share = tailShareOf(star, line.meters);
        const above = bornAbove * (1 - stepOf(seconds + STEP_SECONDS, 0, COMES_DOWN_SECONDS));

        age.value = seconds;
        gem.visible = stoppedSeconds === null;
        gem.scale.setScalar(size);
        gem.rotation.z = seconds * turnsPerSecond * Math.PI * 2;
        tail.scale.set(line.width, 1, line.meters * share);
        object.position.set(x, floorHeightAt({ x, z }) + FLIGHT_HEIGHT + above, z);
        object.rotation.y = heading;
      },
    };
  };
}
