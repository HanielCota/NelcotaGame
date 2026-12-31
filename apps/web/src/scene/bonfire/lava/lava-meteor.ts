import {
  floorHeightAt,
  type GroundPoint,
  LAVA_METEOR,
  type LavaMeteor,
  smoothstep as stepOf,
} from "@nelcota/game";
import {
  type BufferGeometry,
  Group,
  IcosahedronGeometry,
  MathUtils,
  Matrix4,
  Mesh,
  PlaneGeometry,
  Vector3,
} from "three";
import { mergeVertices } from "three/addons/utils/BufferGeometryUtils.js";
import {
  mix,
  mx_noise_float,
  normalWorld,
  positionGeometry,
  smoothstep,
  uniform,
  uv,
  vec2,
  vec3,
} from "three/tsl";
import { MeshBasicNodeMaterial, type UniformNode } from "three/webgpu";

import { DRAW_ORDER } from "../../drawing/draw-order";
import { brushNoise, createGlowPaint, past } from "../../drawing/paint/brush";
import { createOutlines } from "../../drawing/paint/outline";
import { paint } from "../../drawing/paint/paint";
import { createShockCrown, CROWN_SECONDS } from "../../skills/shock-crown";
import { LAVA } from "../bonfire-paint";
import { createLavaGround, type LavaLife } from "./lava-ground";

const ROCK_METERS = 1.35;
const START_HEIGHT = 15;
const FALL_CURVE = 1.35;

/** It comes from the side, so it reads as something thrown and not as a post. */
const LEAN = -0.38;

/** After the blow the rock goes down into its own lava. */
const SINK_SECONDS = 0.28;

const TAIL = { meters: 9, width: 3.4 } as const;
const TAIL_FADE_SECONDS = 0.22;
const OPEN_SECONDS = 0.3;
const CROWN_METERS = 2.6;

/** The mark of a meteor that comes, or one that already fell. */
export interface ShownMeteor extends GroundPoint {
  /** Seconds since she raised the staff. */
  gestureSeconds: number;
  /** Seconds since it was called. 0 before that. */
  seconds: number;
}

export type CalledMeteor = LavaMeteor & { seconds: number };

export interface MeteorDrawing {
  object: Group;
  show: (meteor: ShownMeteor) => void;
}

/** A lump with flat sides, always the same one. */
function createRock(): BufferGeometry {
  const ball = new IcosahedronGeometry(ROCK_METERS, 2)
    .deleteAttribute("uv")
    .deleteAttribute("normal");
  const rock = mergeVertices(ball); // or its outline would come apart at each side
  const places = rock.getAttribute("position");
  const corner = new Vector3();

  for (let index = 0; index < places.count; index += 1) {
    corner.fromBufferAttribute(places, index);

    const lump =
      Math.sin(corner.x * 2.3 + 1) * Math.cos(corner.y * 2.9) + Math.sin(corner.z * 3.1 + corner.x);

    corner.multiplyScalar(1 + lump * 0.1);
    places.setXYZ(index, corner.x, corner.y, corner.z);
  }

  rock.computeVertexNormals();

  return rock;
}

/** Dark sides, and light that comes out of the cracks. */
function createRockPaint(): MeshBasicNodeMaterial {
  const lit = normalWorld.dot(vec3(-0.45, 0.7, 0.5).normalize());
  const crack = mx_noise_float(positionGeometry.mul(1.5)).abs();
  const stone = mix(paint(LAVA.black), paint(LAVA.stone), past(lit, 0.1));
  const lighter = mix(stone, paint(LAVA.sunny), past(lit, 0.72));
  const cracked = mix(lighter, paint(LAVA.orange), past(crack.negate(), -0.1));

  return new MeshBasicNodeMaterial({
    transparent: true, // only to be drawn after the night
    colorNode: mix(cracked, paint(LAVA.white), past(crack.negate(), -0.035)),
  });
}

/** The fire that the rock leaves in the sky. */
function createTail(age: UniformNode<"float", number>, left: UniformNode<"float", number>): Mesh {
  const place = uv(); // y goes from 0, under the rock, to 1, high in the sky
  const aside = place.x.sub(0.5).abs().mul(2);
  const torn = brushNoise(vec2(place.x.mul(4.5), place.y.mul(2.6).sub(age.mul(5))));
  const wide = mix(0.82, 0.12, place.y).mul(smoothstep(0, 0.1, place.y));
  const heat = wide.sub(aside).add(torn.sub(0.5).mul(mix(0.35, 0.9, place.y)));
  const warm = mix(paint(LAVA.red), paint(LAVA.orange), past(heat, 0.12));
  const tail = new Mesh(
    new PlaneGeometry(TAIL.width, TAIL.meters).translate(0, TAIL.meters / 2 - ROCK_METERS, 0),
    createGlowPaint({
      colorNode: mix(
        mix(warm, paint(LAVA.yellow), past(heat, 0.32)),
        paint(LAVA.white),
        past(heat, 0.52),
      ),
      opacityNode: past(heat, 0)
        .mul(smoothstep(1, 0.6, place.y))
        .mul(left)
        .mul(0.95),
    }),
  );

  tail.renderOrder = DRAW_ORDER.effect;

  return tail;
}

/** Prepares the rock that every meteor shares. */
export function createLavaMeteorMaker(): () => MeteorDrawing {
  const shape = createRock();
  const rockPaint = createRockPaint();

  return () => {
    const life: LavaLife = {
      open: uniform(0),
      fall: uniform(0),
      age: uniform(-1),
      heat: uniform(1),
    };
    const left = uniform(1);
    const time = uniform(0);
    const ground = createLavaGround(life);
    const crown = createShockCrown(life.age, {
      reach: LAVA_METEOR.reach * 1.05,
      height: CROWN_METERS,
      tones: [LAVA.red, LAVA.orange, LAVA.yellow],
    });
    const body = new Mesh(shape, rockPaint);
    const rock = new Group().add(createOutlines(shape, [new Matrix4()]), body);
    const flying = new Group().add(createTail(time, left), rock);
    const sky = new Group().add(flying, crown);

    body.renderOrder = DRAW_ORDER.effect;
    flying.rotation.z = LEAN;

    return {
      object: new Group().add(ground.object, sky),
      show({ x, z, gestureSeconds, seconds }) {
        const { landsAt, drops, secondsPerDrop, coolsFor } = LAVA_METEOR;
        const age = seconds - landsAt;
        const coldAt = drops * secondsPerDrop;
        const fall = Math.min(seconds / landsAt, 1);
        const sunk = stepOf(age, 0, SINK_SECONDS);
        const high = START_HEIGHT * (1 - fall ** FALL_CURVE) + ROCK_METERS * (0.5 - sunk * 1.6);

        life.open.value = stepOf(gestureSeconds, 0, OPEN_SECONDS);
        life.fall.value = fall;
        life.age.value = age;
        life.heat.value = 1 - stepOf(age, coldAt - 0.2, coldAt + coolsFor);
        left.value = 1 - stepOf(age, 0, TAIL_FADE_SECONDS);
        time.value = seconds;
        flying.visible = seconds > 0 && sunk < 1;
        flying.position.set(Math.sin(-LEAN) * high, Math.cos(LEAN) * high, 0);
        rock.rotation.set(fall * 5, fall * 3, 0);
        rock.scale.setScalar(MathUtils.lerp(1, 0.6, sunk));
        crown.visible = age >= 0 && age < CROWN_SECONDS;
        sky.position.set(x, floorHeightAt({ x, z }), z);
        ground.lay({ x, z });
      },
    };
  };
}
