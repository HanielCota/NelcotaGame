import {
  type ArrowKind,
  ARROWS,
  CONSTELLATION,
  floorHeightAt,
  smoothstep as stepOf,
} from "@nelcota/game";
import { Group, Mesh, PlaneGeometry, Quaternion, Vector3 } from "three";
import { float, mix, positionGeometry, sin, smoothstep, uniform, uv, vec2, vec3 } from "three/tsl";
import type { Node, UniformNode } from "three/webgpu";

import { DRAW_ORDER } from "../../drawing/draw-order";
import { brushNoise, createGlowPaint, past } from "../../drawing/paint/brush";
import { paint } from "../../drawing/paint/paint";
import { type DrawnArrow, FLIGHT_HEIGHT, type FlyingArrow, tailShareOf } from "../../ice/ice-arrow";
import { FACING_CAMERA } from "../../view/camera";
import { ECLIPSE, paintOver } from "../eclipse-paint";
import { createCorePaint } from "./abyss-paint";

type FlameKind = Extract<ArrowKind, "starCrystal">;

export const FLAME_LOOKS = {
  starCrystal: { size: 0.62, tail: { meters: 4.4, width: 0.95 } },
} as const satisfies Record<FlameKind, unknown>;

/**
 * The five open to the sides and close again over the danger, each one on its own curve. The match
 * moves them almost straight, so this is only how they look.
 */
const CURVE = { seconds: 0.36, aside: 0.85, up: 0.7 } as const;

/** They come from around the head of the scepter. */
const BORN_ABOVE = 0.95;
const COMES_DOWN_SECONDS = 0.26;

const PIECES = 28;
const TO_PICTURE = FACING_CAMERA.clone().invert();
const AHEAD = new Vector3(0, 0, 1);

export function isFlame(arrow: DrawnArrow): arrow is DrawnArrow & { kind: FlameKind } {
  return arrow.kind === "starCrystal";
}

/** From -1 to 1: which one of the five it is. The match gives them names in a row. */
function sideOf(id: string): number {
  const number = Number(id.split("-").at(-1));
  const last = CONSTELLATION.crystals - 1;

  return Number.isInteger(number) ? ((number % CONSTELLATION.crystals) / last) * 2 - 1 : 0;
}

function curveAt(seconds: number): number {
  return Math.sin(Math.PI * Math.min(seconds / CURVE.seconds, 1));
}

interface TailLook {
  age: UniformNode<"float", number>;
  /** Meters of it that are out. */
  meters: UniformNode<"float", number>;
  aside: UniformNode<"float", number>;
  up: UniformNode<"float", number>;
}

/** How far from the straight way the fire was when it passed there. */
function curveBehind({ age }: TailLook, behind: Node<"float">): Node<"float"> {
  const then = age.sub(behind.div(ARROWS.starCrystal.metersPerSecond)).max(0);

  return sin(then.div(CURVE.seconds).min(1).mul(Math.PI)).sub(
    sin(age.div(CURVE.seconds).min(1).mul(Math.PI)),
  );
}

/** A violet line, dark smoke around it and embers that stay behind. */
function createTail(look: TailLook): Mesh {
  const { age, meters, aside: toSide, up } = look;
  const { width } = FLAME_LOOKS.starCrystal.tail;
  const place = uv(); // y goes from 0, at the fire, to 1, far behind
  const aside = place.x.sub(0.5).abs().mul(2);
  const behind = positionGeometry.z.negate().mul(meters);
  const curve = curveBehind(look, behind);
  const smoke = brushNoise(vec2(place.x.mul(3), behind.mul(0.9).add(age.mul(-3))));
  const body = place.y.oneMinus().mul(0.9).sub(aside).add(smoke.sub(0.5).mul(0.9));
  const fire = place.y.oneMinus().mul(0.55).sub(aside).add(smoke.sub(0.5).mul(0.5));
  const line = past(place.y.oneMinus().mul(0.17).sub(aside), 0);
  const grains = brushNoise(vec2(place.x.mul(8), behind.mul(3.4)));
  const embers = past(grains, 0.8).mul(smoothstep(1, 0.6, place.y));
  const dark = {
    color: paint(ECLIPSE.ink),
    opacity: past(body, 0).mul(mix(0.6, 0.1, place.y)),
  };
  const lit = paintOver(dark, paint(ECLIPSE.violet), past(fire, 0).mul(mix(0.95, 0.4, place.y)));
  const sparked = paintOver(lit, paint(ECLIPSE.ember), embers);
  const { color, opacity } = paintOver(sparked, paint(ECLIPSE.light), line);
  const tail = new Mesh(
    new PlaneGeometry(1, 1, 1, PIECES).rotateX(-Math.PI / 2).translate(0, 0, -0.5),
    createGlowPaint({
      positionNode: vec3(
        positionGeometry.x.mul(float(width)).add(curve.mul(toSide)),
        curve.mul(up),
        behind.negate(),
      ),
      colorNode: color,
      opacityNode: opacity,
    }),
  );

  tail.renderOrder = DRAW_ORDER.effect;
  tail.frustumCulled = false; // the paint bends it

  return tail;
}

/** The turn that makes the flames of a drawing go back, as seen by the camera. */
function streamBack(turn: Quaternion, way: Vector3): Quaternion {
  way.applyQuaternion(TO_PICTURE);

  return turn.setFromAxisAngle(AHEAD, Math.atan2(way.x, -way.y)).premultiply(FACING_CAMERA);
}

/** A fire of the abyss on its way to who has a seal. */
export function createFlameShot(): FlyingArrow<FlameKind> {
  const seed = uniform(0);
  const look: TailLook = { age: uniform(0), meters: uniform(1), aside: uniform(0), up: uniform(0) };
  const core = new Mesh(new PlaneGeometry(2, 2), createCorePaint({ age: look.age, seed }));
  const tail = createTail(look);
  const object = new Group().add(core, tail);
  const way = new Vector3();

  core.renderOrder = DRAW_ORDER.front;

  return {
    object,
    show(flame) {
      const { id, x, z, heading, seconds, stoppedSeconds } = flame;
      const { size, tail: line } = FLAME_LOOKS.starCrystal;
      const side = sideOf(id);
      const [sin, cos] = [Math.sin(heading), Math.cos(heading)];
      const aside = side * CURVE.aside;
      const up = CURVE.up * (1 - Math.abs(side) * 0.6);
      const curve = curveAt(seconds);
      const above = BORN_ABOVE * (1 - stepOf(seconds, 0, COMES_DOWN_SECONDS)) + curve * up;

      seed.value = side * 5 + 20;
      look.age.value = seconds;
      look.meters.value = line.meters * tailShareOf(flame, line.meters);
      look.aside.value = aside;
      look.up.value = up;
      core.visible = stoppedSeconds === null;
      core.scale.setScalar(size);
      object.position.set(
        x + cos * aside * curve,
        floorHeightAt({ x, z }) + FLIGHT_HEIGHT + above,
        z - sin * aside * curve,
      );
      tail.rotation.y = heading;
      streamBack(core.quaternion, way.set(sin, 0, cos));
    },
  };
}
