import {
  findLying,
  floorHeightAt,
  type GroundPoint,
  hearthOf,
  type Hope,
  type Phase,
  type Player,
  REBIRTH,
  stepsIn,
} from "@nelcota/game";
import { CylinderGeometry, Group, Mesh, PlaneGeometry } from "three";
import { atan, float, mix, positionGeometry, smoothstep, uniform, uv } from "three/tsl";

import { DRAW_ORDER } from "../drawing/draw-order";
import { createGlowPaint, past, ring } from "../drawing/paint/brush";
import { paint } from "../drawing/paint/paint";
import { MARK_HEIGHT } from "../training/danger-mark";

const PAST_THE_RING = 1.2;
const BEAM_METERS = 7;
const BEAM_RADIUS = 0.42;

/** Somebody beside the campfire who waits for a friend. */
export interface ShownRescue extends GroundPoint {
  readonly id: string;
  /** How much of the time of the friend already passed, from 0 to 1. */
  readonly share: number;
  readonly age: number;
}

export interface RescueLight {
  readonly object: Group;
  show: (rescue: ShownRescue) => void;
}

interface RescueScene {
  readonly phase: Phase;
  readonly hope: Hope;
  readonly people: ReadonlyMap<string, GroundPoint & Pick<Player, "action">>;
}

/** Everybody that a friend may help now, in the place where they lie. */
export function findRescues(
  { phase, hope, people }: RescueScene,
  age: number,
): readonly ShownRescue[] {
  // Alone nobody waits, and without a rebirth nobody comes back.
  if (hope.rebirthsLeft === 0 || hope.isLost || people.size < 2) {
    return [];
  }

  return findLying(people, hearthOf(phase), hope.haul).map(([id, { x, z }]) => {
    const steps = hope.vigil?.who === id ? hope.vigil.steps : 0;

    return { id, x, z, age, share: Math.min(steps / stepsIn(REBIRTH.vigilSeconds), 1) };
  });
}

function createLife() {
  return { filled: uniform(0), age: uniform(0) };
}

/** The place where a friend has to stay, and a ring inside it that fills while they stay. */
function paintRing({ filled, age }: ReturnType<typeof createLife>) {
  const spot = positionGeometry.xy.mul(PAST_THE_RING);
  const reach = spot.length();
  const turn = atan(spot.x, spot.y)
    .div(Math.PI * 2)
    .add(0.5);
  const breath = age.mul(3).sin().mul(0.12).add(0.88);
  const border = ring(reach, float(0.98), float(0.035));
  const vigil = ring(reach, float(0.84), float(0.09)).mul(past(filled.sub(turn), 0));
  const glow = smoothstep(1.15, 0.2, reach).mul(0.4);

  return createGlowPaint({
    colorNode: mix(mix(paint("#ffb01f"), paint("#fff3a0"), border), paint("#ffffff"), vigil),
    opacityNode: glow.max(border).mul(breath).max(vigil),
  });
}

/** It is seen over the houses and the trees, from far away. */
function paintBeam({ age }: ReturnType<typeof createLife>) {
  const height = uv().y;
  const breath = age.mul(3).sin().mul(0.08).add(0.42);

  return createGlowPaint({
    colorNode: mix(paint("#fff3a0"), paint("#ffb01f"), height),
    opacityNode: smoothstep(1, 0.1, height).mul(breath),
  });
}

export function createRescueLight(): RescueLight {
  const life = createLife();
  const circle = new Mesh(new PlaneGeometry(2, 2), paintRing(life));
  const beam = new Mesh(
    new CylinderGeometry(BEAM_RADIUS * 1.5, BEAM_RADIUS, BEAM_METERS, 20, 1, true),
    paintBeam(life),
  );
  const object = new Group().add(circle, beam);

  circle.rotation.x = -Math.PI / 2;
  circle.scale.setScalar(REBIRTH.reach * PAST_THE_RING);
  circle.renderOrder = DRAW_ORDER.mark;
  beam.position.y = BEAM_METERS / 2;
  beam.renderOrder = DRAW_ORDER.effect;

  return {
    object,
    show({ x, z, share, age }) {
      object.position.set(x, floorHeightAt({ x, z }) + MARK_HEIGHT, z);
      life.filled.value = share;
      life.age.value = age;
    },
  };
}
