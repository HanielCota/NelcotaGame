import {
  altarOf,
  floorHeightAt,
  type GroundPoint,
  landOf,
  type Phase,
  RITUAL,
  SUN_SLAB_RADIUS,
} from "@nelcota/game";
import { CylinderGeometry, Group, MathUtils, Mesh, PlaneGeometry, Vector4 } from "three";
import {
  atan,
  float,
  fract,
  mix,
  positionGeometry,
  smoothstep,
  step,
  uniform,
  uv,
  vec4,
} from "three/tsl";

import { DRAW_ORDER } from "../drawing/draw-order";
import { createGlowPaint, past, ring } from "../drawing/paint/brush";
import { paint } from "../drawing/paint/paint";
import { MARK_HEIGHT } from "../training/danger-mark";

/** The light goes a little past the stone. */
const PAST_THE_SUN = 1.3;
const RAYS = 12;
const QUARTERS = 4;

/** The Roda de Pedra has the sun carved in the stone, and the others have it painted. */
const PAINTED = 0.75;
const LIGHT_PER_SECOND = 3;
const FADE_PER_SECOND = 1.6;

const BEAM_METERS = 10;
const BEAM_RADIUS = 0.7;

export interface ShownSun {
  readonly phase: Phase;
  /** If each quarter has its light, in the order of the trees. */
  readonly quarters: readonly boolean[];
  /** From 0 to 1, how much of the ritual is done. */
  readonly share: number;
  /** Null before the sun is full. */
  readonly wakingSeconds: number | null;
}

export interface AltarSun {
  readonly object: Group;
  show: (sun: ShownSun, seconds: number) => void;
}

function createLife() {
  return {
    resting: uniform(0),
    quarters: uniform(new Vector4()),
    /** From 0 to 1, when the four are lit. */
    ready: uniform(0),
    share: uniform(0),
    flash: uniform(0),
    age: uniform(0),
  };
}

type Life = ReturnType<typeof createLife>;

function breathOf(age: Life["age"]) {
  return age.mul(3.4).sin().mul(0.5).add(0.5);
}

function paintSun({ resting, quarters, ready, share, flash, age }: Life) {
  const spot = positionGeometry.xy.mul(PAST_THE_SUN);
  const reach = spot.length();
  const turn = atan(spot.x, spot.y)
    .div(Math.PI * 2)
    .add(0.5);
  const besideRay = fract(turn.mul(RAYS)).sub(0.5).abs();
  // Each ray gets thinner towards its point.
  const rays = past(smoothstep(0.84, 0.42, reach).mul(0.3).sub(besideRay), 0).mul(
    step(0.42, reach),
  );
  const heart = past(float(0.33).sub(reach), 0);
  const border = ring(reach, float(0.96), float(0.035));
  const inSun = step(reach, 1);
  // A dark cross keeps the four quarters apart, so the missing ones are counted at once.
  const besideCross = fract(turn.mul(QUARTERS)).sub(0.5).abs().sub(0.5).abs().mul(reach);
  const isInside = smoothstep(0.012, 0.024, besideCross);
  const place = turn.mul(QUARTERS);
  const slots = vec4(
    step(place, 1),
    step(1, place).mul(step(place, 2)),
    step(2, place).mul(step(place, 3)),
    step(3, place),
  );
  const lit = slots.dot(quarters);
  const breath = breathOf(age);
  const pulse = mix(float(0.86), breath.mul(0.35).add(0.75), ready);
  const drawing = heart.max(rays).max(border).mul(isInside);
  const glow = smoothstep(1.28, 0.1, reach).mul(0.46);
  const wash = inSun.mul(isInside).mul(0.34);
  const filled = ring(reach, float(0.88), float(0.07)).mul(past(share.sub(turn), 0));
  const gold = mix(paint("#ffac1c"), paint("#fff0a0"), drawing);

  return createGlowPaint({
    colorNode: mix(mix(paint("#8a4b1c"), gold, lit), paint("#ffffff"), filled.max(flash)),
    opacityNode: drawing
      .mul(resting)
      .max(drawing.max(wash).max(glow).mul(lit).mul(pulse))
      .max(filled)
      .max(smoothstep(1.28, 0.3, reach).mul(flash)),
  });
}

/** It is seen over the stones and the trees, and says where to go. */
function paintBeam({ ready, flash, age }: Life) {
  const height = uv().y;
  const strength = ready.mul(breathOf(age).mul(0.16).add(0.3)).max(flash.mul(0.8));

  return createGlowPaint({
    colorNode: mix(paint("#fff3a0"), paint("#ffb01f"), height),
    opacityNode: smoothstep(1, 0.05, height).mul(strength),
  });
}

/** How strong the light is while the last boss wakes up: all of it at once, and then it leaves. */
function flashAt(wakingSeconds: number | null): number {
  if (wakingSeconds === null) {
    return 0;
  }

  return (
    MathUtils.smoothstep(wakingSeconds, 0, 0.15) *
    (1 - MathUtils.smoothstep(wakingSeconds, 0.35, 1.2))
  );
}

/** The sun on the floor of the last fight. Each tree that was freed lights one quarter of it. */
export function createAltarSun(): AltarSun {
  const life = createLife();
  const sun = new Mesh(new PlaneGeometry(2, 2), paintSun(life));
  const beam = new Mesh(
    new CylinderGeometry(BEAM_RADIUS * 1.6, BEAM_RADIUS, BEAM_METERS, 24, 1, true),
    paintBeam(life),
  );
  const object = new Group().add(sun, beam);

  sun.rotation.x = -Math.PI / 2;
  sun.scale.setScalar(SUN_SLAB_RADIUS * PAST_THE_SUN);
  sun.renderOrder = DRAW_ORDER.mark;
  beam.position.y = BEAM_METERS / 2;
  beam.renderOrder = DRAW_ORDER.effect;

  function placeAt(altar: GroundPoint): void {
    object.position.set(altar.x, floorHeightAt(altar) + MARK_HEIGHT, altar.z);
  }

  return {
    object,
    show({ phase, quarters, share, wakingSeconds }, seconds) {
      object.visible = quarters.length > 0;
      const isSpent = wakingSeconds !== null && wakingSeconds > RITUAL.wakingSeconds / 4;
      const isReady = object.visible && quarters.every(Boolean) && !isSpent;
      const now = life.quarters.value;
      const lights = quarters.map((isLit, index) =>
        MathUtils.damp(
          now.getComponent(index),
          Number(isLit && !isSpent),
          isSpent ? FADE_PER_SECOND : LIGHT_PER_SECOND,
          seconds,
        ),
      );

      placeAt(altarOf(phase));
      now.fromArray([...lights, 0, 0, 0, 0]);
      life.resting.value = landOf(phase).name === "meadow" ? 0 : PAINTED;
      life.ready.value = MathUtils.damp(
        life.ready.value,
        Number(isReady),
        LIGHT_PER_SECOND,
        seconds,
      );
      life.share.value = wakingSeconds === null ? share : 0;
      life.flash.value = flashAt(wakingSeconds);
      life.age.value += seconds;
      beam.visible = life.ready.value > 0.02 || life.flash.value > 0;
    },
  };
}
