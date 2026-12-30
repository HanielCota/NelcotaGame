import { type ArrowKind, ARROWS, floorHeightAt, type GroundPoint } from "@nelcota/game";
import { Color, Group, Mesh, type Object3D, PlaneGeometry } from "three";
import { mix, smoothstep, uniform, uv } from "three/tsl";

import { createArrowMaker } from "../characters/weapons/arrow-shape";
import { DRAW_ORDER } from "../drawing/draw-order";
import { createGlowPaint, past } from "../drawing/paint/brush";

/** The height of the string when the bow is drawn. */
const FLIGHT_HEIGHT = 1.55;

/** The light is born round, like the head of a comet. Higher is shorter. */
const ROUND_HEAD = 5;

/** The light of a shot of who stood still is this many times wider, so people see that it is stronger. */
export const STEADY_WIDTH = 1.8;

interface ArrowLook {
  /** How many times bigger than the one in the hand. The camera is far. */
  size: number;
  /** The light that it leaves behind, in meters. */
  trail: { meters: number; width: number; color: Color };
}

/** The ones of the common bow. Every other arrow is of ice. */
export type WoodArrowKind = "arrow" | "strongArrow" | "leapArrow" | "sunArrow";

const LOOKS: Record<WoodArrowKind, ArrowLook> = {
  arrow: { size: 1.35, trail: { meters: 2.4, width: 0.2, color: new Color("#ffe7a8") } },
  strongArrow: { size: 1.7, trail: { meters: 3.6, width: 0.46, color: new Color("#ffc535") } },
  leapArrow: { size: 1.7, trail: { meters: 3.2, width: 0.5, color: new Color("#5db8f5") } },
  sunArrow: { size: 3.6, trail: { meters: 6.5, width: 2.3, color: new Color("#ffae1f") } },
};

/** An arrow of the match, at the moment of the picture. */
export interface ShownArrow extends GroundPoint {
  id: string;
  kind: ArrowKind;
  heading: number;
  isSteady: boolean;
  /** Seconds since it left the bow. */
  seconds: number;
}

export type ShownWoodArrow = ShownArrow & { kind: WoodArrowKind };

export function isWoodArrow(arrow: ShownArrow): arrow is ShownWoodArrow {
  return arrow.kind in LOOKS;
}

export interface FlyingArrow<Shown extends ShownArrow = ShownWoodArrow> {
  object: Object3D;
  show: (arrow: Shown) => void;
}

/** Prepares what every arrow shares. */
export function createFlyingArrowMaker(): () => FlyingArrow {
  const createArrow = createArrowMaker("wood");
  // Its end is at the origin, and it goes back from there, lying down.
  const trailShape = new PlaneGeometry(1, 1).rotateX(-Math.PI / 2).translate(0, 0, -0.5);

  return () => {
    const object = new Group();
    const arrow = createArrow();
    const color = uniform(new Color());
    const place = uv(); // y goes from 0, at the arrow, to 1, far behind
    const aside = place.x.sub(0.5).abs().mul(2);
    const width = smoothstep(0, 1, place.y).oneMinus().mul(place.y.mul(ROUND_HEAD).min(1).sqrt());
    const inside = width.sub(aside);
    const trail = new Mesh(
      trailShape,
      createGlowPaint({
        colorNode: mix(color, uniform(new Color("#fffdf2")), past(inside, 0.5)),
        opacityNode: past(inside, 0).mul(width).mul(0.85),
      }),
    );

    trail.renderOrder = DRAW_ORDER.effect;
    object.add(arrow, trail);

    return {
      object,
      show({ kind, x, z, heading, isSteady, seconds }) {
        const { size, trail: tail } = LOOKS[kind];
        const wide = isSteady ? STEADY_WIDTH : 1;
        const flown = seconds * ARROWS[kind].metersPerSecond;

        arrow.scale.setScalar(size);
        trail.scale.set(tail.width * wide, 1, Math.min(tail.meters, Math.max(flown, 0.01)));
        trail.position.z = size * 0.8;
        color.value.copy(tail.color);
        object.position.set(x, floorHeightAt({ x, z }) + FLIGHT_HEIGHT, z);
        object.rotation.y = heading;
      },
    };
  };
}
