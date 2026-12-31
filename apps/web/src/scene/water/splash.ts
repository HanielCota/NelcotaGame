import { pointAhead, type Waterfall } from "@nelcota/game";
import { Group, Mesh, PlaneGeometry, Vector3 } from "three";
import {
  float,
  hash,
  instanceIndex,
  mix,
  positionGeometry,
  smoothstep,
  time,
  uv,
  vec2,
  vec3,
} from "three/tsl";

import { DRAW_ORDER } from "../drawing/draw-order";
import { placeMatrix } from "../drawing/instances";
import { brushNoise } from "../drawing/paint/brush";
import { createFlatPaint } from "../drawing/paint/toon";
import { createSwarm } from "../drawing/swarm";
import { FACING_CAMERA } from "../view/camera";
import { WATER_LEVEL_METERS } from "./water-level";
import type { WaterPattern } from "./water-pattern";

const OVER_THE_WATER_METERS = 0.012;

/** How far the foam goes: to each side of the fall, and away from it. */
const FOAM = { beside: 0.75, ahead: 1.5 };

const PUFFS = 16;
const PUFF_SECONDS = 1.3;
const PUFF_METERS = { young: 0.16, old: 0.46 };
const RISE_METERS = 0.55;

/** The foam that boils where the water falls, and opens in arcs over the pool. */
function createBoil({ x, z, heading, halfWidth }: Waterfall, { foam }: WaterPattern): Mesh {
  const place = uv().mul(2).sub(1);
  const reach = place.length();
  const outward = place.div(reach.max(0.001));
  const lace = foam(place.mul(0.34).sub(outward.mul(time.mul(0.09).fract()).mul(0.2)));
  const torn = brushNoise(place.mul(2.6).sub(outward.mul(time.mul(0.35))));
  const arcs = reach.mul(3.2).sub(time.mul(0.55)).fract();
  const arc = smoothstep(0.16, 0.05, arcs.sub(0.5).abs()).mul(torn);
  const strength = mix(float(1.15), float(0), smoothstep(0.1, 1, reach));
  const boiling = strength.mul(lace.mul(0.5).add(torn.mul(0.75)));

  const paint = createFlatPaint({ color: "#fbfffb" });

  paint.maskNode = boiling.greaterThan(0.42).or(arc.mul(strength).greaterThan(0.2));

  const boil = new Mesh(
    new PlaneGeometry((halfWidth + FOAM.beside) * 2, FOAM.ahead * 2).rotateX(-Math.PI / 2),
    paint,
  );

  boil.applyMatrix4(
    placeMatrix({ x, y: WATER_LEVEL_METERS + OVER_THE_WATER_METERS, z, turn: heading }),
  );

  return boil;
}

/** Small clouds of drops that jump from the foot of the fall and are gone at once. */
function createSpray({ x, z, heading, halfWidth }: Waterfall): Mesh {
  const number = float(instanceIndex);
  const age = time
    .div(PUFF_SECONDS)
    .add(hash(number.add(31)))
    .fract();
  const across = hash(number.add(7)).mul(2).sub(1).mul(halfWidth);
  const ahead = hash(number.add(113)).mul(0.35).add(age.mul(0.4));
  const radius = mix(float(PUFF_METERS.young), float(PUFF_METERS.old), age);
  const right = vec2(Math.cos(heading), -Math.sin(heading));
  const forward = vec2(Math.sin(heading), Math.cos(heading));
  const ground = right.mul(across).add(forward.mul(ahead));
  const height = age.mul(float(2).sub(age)).mul(RISE_METERS);

  const inside = uv().mul(2).sub(1);
  const reach = inside.length();
  const curls = brushNoise(inside.mul(1.4).add(number.mul(5.7)));
  const body = smoothstep(0.35, 0.6, reach.oneMinus().add(curls.sub(0.5).mul(0.7)));

  const spray = createSwarm({
    geometry: new PlaneGeometry(2, 2).applyQuaternion(FACING_CAMERA),
    material: createFlatPaint({
      color: "#fbfffb",
      transparent: true,
      depthWrite: false,
      opacityNode: body
        .mul(smoothstep(0, 0.15, age))
        .mul(age.oneMinus())
        .mul(0.8),
      positionNode: positionGeometry
        .mul(radius)
        .add(vec3(ground.x.add(x), height.add(WATER_LEVEL_METERS), ground.y.add(z))),
    }),
    count: PUFFS,
    middle: new Vector3(x, 0, z),
    radius: halfWidth + 1.5,
  });

  spray.renderOrder = DRAW_ORDER.smoke;

  return spray;
}

/** What the water does to the pool that it falls into, some meters in front of the cliff. */
export function createSplash(fall: Waterfall, ahead: number, pattern: WaterPattern): Group {
  const foot = { ...fall, ...pointAhead(fall, fall.heading, ahead) };
  const splash = new Group();

  splash.add(createBoil(foot, pattern), createSpray(foot));

  return splash;
}
