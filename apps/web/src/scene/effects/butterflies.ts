import {
  Color,
  Group,
  InstancedBufferAttribute,
  type InstancedMesh,
  type Material,
  Sphere,
  Vector3,
} from "three";
import {
  attribute,
  cos,
  hash,
  mix,
  normalize,
  positionGeometry,
  sin,
  smoothstep,
  time,
  vec3,
} from "three/tsl";
import type { Node } from "three/webgpu";

import { byChunk } from "../drawing/instances";
import { createFlatPaint } from "../drawing/paint/toon";
import { butterflies as awake } from "../drawing/season";
import { createSwarm } from "../drawing/swarm";
import type { Perch } from "./butterfly-perches";
import { createButterflyShape } from "./butterfly-shape";

const TONES = ["#ff9a2e", "#4aa8ff", "#fff3d6", "#ff7fb0", "#ffd83d"] as const;
const PERCH = "perch";

/** One trip around the flower, and the rest on it. */
const TRIP_SECONDS = 15;
const LEAVES = 0.02;
const LANDS = 0.76;
const TRIP_METERS = 1.5;
const RISE_METERS = 0.75;
/** Nobody goes farther than this from its flower. */
const REACH_METERS = 4;
const FULL_TURN = Math.PI * 2;

const FLAPS_PER_SECOND = 3.4;
const FLAP = { middle: 0.4, reach: 0.85 };
const REST = { middle: 0.75, reach: 0.4, speed: 1.7 };

/** How far from the flower it is in each part of the trip, which starts and ends on the flower. */
function tripAt(turn: Node<"float">): Node<"vec3"> {
  return vec3(
    sin(turn).add(sin(turn.mul(3)).mul(0.3)),
    0,
    cos(turn)
      .oneMinus()
      .mul(0.6)
      .add(sin(turn.mul(2)).mul(0.45)),
  ).mul(TRIP_METERS);
}

/** Turns a shape that looks to the south to where it goes. */
function lookAlong(point: Node<"vec3">, way: Node<"vec3">): Node<"vec3"> {
  return vec3(
    way.z.mul(point.x).add(way.x.mul(point.z)),
    point.y,
    way.z.mul(point.z).sub(way.x.mul(point.x)),
  );
}

/** The wings go up and down around the body, fast in the air and slowly on a flower. */
function flap(flying: Node<"float">, phase: Node<"float">): Node<"vec3"> {
  const inTheAir = sin(time.mul(FLAPS_PER_SECOND * FULL_TURN).add(phase.mul(50)))
    .mul(FLAP.reach)
    .add(FLAP.middle);
  const onTheFlower = sin(time.mul(REST.speed).add(phase.mul(30)))
    .mul(REST.reach)
    .add(REST.middle);
  const lift = mix(onTheFlower, inTheAir, flying);
  const { x, y, z } = positionGeometry;

  return vec3(x.mul(cos(lift)), y.add(x.abs().mul(sin(lift))), z);
}

function fly(): Node<"vec3"> {
  const perch = attribute<"vec4">(PERCH, "vec4");
  const phase = hash(perch.w.mul(10));
  const cycle = time.div(TRIP_SECONDS).add(phase).fract();
  const flying = smoothstep(LEAVES, LEAVES + 0.05, cycle).mul(
    smoothstep(LANDS - 0.05, LANDS, cycle).oneMinus(),
  );
  const turn = smoothstep(LEAVES, LANDS, cycle).mul(FULL_TURN);
  const trip = tripAt(turn);
  const way = normalize(tripAt(turn.add(0.08)).sub(trip));

  // Never a clean curve: the air takes something so light up and down.
  const drift = vec3(
    sin(time.mul(1.9).add(phase.mul(40))).mul(0.2),
    sin(time.mul(3.1).add(phase.mul(60))).mul(0.14),
    sin(time.mul(1.5).add(phase.mul(80))).mul(0.2),
  ).mul(flying);
  const rise = vec3(0, sin(turn.mul(0.5)).mul(RISE_METERS), 0);
  const body = lookAlong(flap(flying, phase), way);
  const start = vec3(sin(perch.w), 0, cos(perch.w));

  return lookAlong(body.mul(awake).add(trip).add(rise).add(drift), start).add(perch.xyz);
}

interface Butterfly extends Perch {
  readonly tone: Color;
}

/** The ones that live near each other, so the camera skips the ones that it does not see. */
function createNeighbours(neighbours: readonly Butterfly[], material: Material): InstancedMesh {
  const geometry = createButterflyShape();
  const places = new Float32Array(neighbours.flatMap(({ x, y, z, turn }) => [x, y, z, turn]));
  const ball = new Sphere().setFromPoints(neighbours.map(({ x, y, z }) => new Vector3(x, y, z)));

  geometry.setAttribute(PERCH, new InstancedBufferAttribute(places, 4));

  const swarm = createSwarm({
    geometry,
    material,
    count: neighbours.length,
    middle: ball.center,
    radius: ball.radius + REACH_METERS,
  });

  neighbours.forEach(({ tone }, index) => {
    swarm.setColorAt(index, tone);
  });
  swarm.castShadow = true; // it tells how high each one flies

  return swarm;
}

/** Butterflies that go around a flower, rest on it and leave again. They sleep at night. */
export function createButterflies(perches: readonly Perch[]): Group {
  const material = createFlatPaint({ vertexColors: true, positionNode: fly() });
  const tones = TONES.map((tone) => new Color(tone));
  const butterflies = perches.flatMap((perch, index) => {
    const tone = tones[index % tones.length];

    return tone === undefined ? [] : [{ ...perch, tone }];
  });

  return new Group().add(
    ...byChunk(butterflies).map((neighbours) => createNeighbours(neighbours, material)),
  );
}
