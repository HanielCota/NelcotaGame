import {
  ALTAR,
  altarOf,
  floorHeightAt,
  landOf,
  type Phase,
  type Player,
  stepsIn,
  type Surroundings,
} from "@nelcota/game";
import { MathUtils, Mesh, PlaneGeometry } from "three";
import { atan, float, fract, mix, positionGeometry, smoothstep, step, uniform } from "three/tsl";

import { DRAW_ORDER } from "../drawing/draw-order";
import { createGlowPaint, past, ring } from "../drawing/paint/brush";
import { paint } from "../drawing/paint/paint";
import { MARK_HEIGHT } from "../training/danger-mark";

/** The drawing goes a little past the stone, and its line ends exactly where the altar works. */
const PAST_THE_ALTAR = 1.25;
const LINE = 0.035;
const RAYS = 12;

/** The Roda de Pedra has the sun carved in the stone, and the others have it painted. */
const PAINTED = 0.75;
const LIGHT_PER_SECOND = 5;

export interface ShownAltar {
  readonly phase: Phase;
  readonly hope: Surroundings["hope"];
  readonly player: Pick<Player, "action">;
  readonly friends: readonly Pick<Player, "action">[];
}

export interface AltarLight {
  object: Mesh;
  show: (altar: ShownAltar, seconds: number) => void;
}

function createLife() {
  return {
    /** How strong the sun is while nobody needs it. */
    resting: uniform(0),
    /** From 0, at rest, to 1, calling for somebody. */
    lit: uniform(0),
    /** How much of the vigil already passed. */
    filled: uniform(0),
    age: uniform(0),
  };
}

function paintSun({ resting, lit, filled, age }: ReturnType<typeof createLife>) {
  const spot = positionGeometry.xy.mul(PAST_THE_ALTAR);
  const reach = spot.length();
  const turn = atan(spot.x, spot.y)
    .div(Math.PI * 2)
    .add(0.5);
  const besideRay = fract(turn.mul(RAYS)).sub(0.5).abs();
  // Each ray gets thinner towards its point.
  const rays = past(smoothstep(0.86, 0.42, reach).mul(0.3).sub(besideRay), 0).mul(
    step(0.42, reach),
  );
  const sun = ring(reach, float(0.31), float(0.035)).max(rays);
  const border = ring(reach, float(1 - LINE), float(LINE));
  const vigil = ring(reach, float(0.92), float(0.08)).mul(past(filled.sub(turn), 0));
  const breath = age.mul(3).sin().mul(0.12).add(0.88);
  const glow = smoothstep(1.24, 0.2, reach).mul(0.5).mul(breath);
  const bright = sun.max(border).mul(breath);
  const gold = mix(paint("#ffb01f"), paint("#fff3a0"), bright);

  return createGlowPaint({
    colorNode: mix(mix(paint("#8a4b1c"), gold, lit), paint("#ffffff"), vigil),
    opacityNode: sun.mul(resting).max(glow.max(bright).mul(lit)).max(vigil.mul(lit)),
  });
}

/** The sun of the floor, which shines while somebody waits to be born again on it. */
export function createAltarLight(): AltarLight {
  const life = createLife();
  const object = new Mesh(new PlaneGeometry(2, 2), paintSun(life));

  object.rotation.x = -Math.PI / 2;
  object.scale.setScalar(ALTAR.radius * PAST_THE_ALTAR);
  object.renderOrder = DRAW_ORDER.mark;

  return {
    object,
    show({ phase, hope, player, friends }, seconds) {
      const isDown = [player, ...friends].some(({ action }) => action.kind === "fallen");
      const isCalling = isDown && hope.rebirthsLeft > 0 && !hope.isLost;
      const { x, z } = altarOf(phase);

      object.position.set(x, floorHeightAt({ x, z }) + MARK_HEIGHT, z);
      life.resting.value = landOf(phase).name === "meadow" ? 0 : PAINTED;
      life.lit.value = MathUtils.damp(life.lit.value, Number(isCalling), LIGHT_PER_SECOND, seconds);
      life.filled.value = Math.min(hope.vigilSteps / stepsIn(ALTAR.vigilSeconds), 1);
      life.age.value += seconds;
    },
  };
}
