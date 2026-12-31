import { floorHeightAt, HEARTH, type Hearth, lerp, smoothstep as stepOf } from "@nelcota/game";
import { CylinderGeometry, Group, Matrix4, Mesh, PlaneGeometry } from "three";
import { atan, float, fract, mix, smoothstep, step, uniform } from "three/tsl";
import type { UniformNode } from "three/webgpu";

import { DRAW_ORDER } from "../drawing/draw-order";
import { createInstances } from "../drawing/instances";
import { brushNoise, createGlowPaint, past, ring } from "../drawing/paint/brush";
import { createOutlines } from "../drawing/paint/outline";
import { paint } from "../drawing/paint/paint";
import { createToonPaint } from "../drawing/paint/toon";
import { createBurnPaint } from "../eclipse/abyss/abyss-paint";
import { type Coat, paintOver } from "../eclipse/eclipse-paint";
import { createGroundDisc, discSpot } from "../eclipse/ground-disc";
import { createRisingSpecks } from "../eclipse/rising-specks";
import type { Marks } from "../enemies/marks";
import { FACING_CAMERA } from "../view/camera";
import { BONFIRE, BONFIRE_TONES } from "./bonfire-paint";
import { createHealingCrosses } from "./healing-crosses";

const FULL_TURN = Math.PI * 2;
const PAST_THE_REACH = 1.05;
const OPENS_SECONDS = 0.22;

/** The wreath of golden leaves inside the border, in shares of the reach. */
const LEAVES = { pairs: 22, stem: 0.85, long: 0.19, wide: 0.034, lean: 0.5 } as const;

/** The green crosses that go up around the fire, in meters and seconds. */
const CROSSES = { count: 7, size: 0.3, rises: 2, perSecond: 0.45, near: 0.9, far: 2.2 } as const;

/** Logs crossed two by two, as in every bonfire of a camp. */
const LOG = { meters: 1.7, thick: 0.14, apart: 0.5, layers: 3 } as const;
const FLAME = { meters: 1.25, rises: 0.8, base: 0.5 } as const;
const SIDE_FLAMES = [
  { x: -0.34, z: 0.2, size: 0.55, seed: 7 },
  { x: 0.36, z: 0.24, size: 0.6, seed: 12 },
] as const;

export type ShownHearth = Pick<Hearth, "x" | "z"> & { seconds: number };

export interface HearthFire {
  object: Group;
  show: (hearth: ShownHearth) => void;
}

interface Life {
  open: UniformNode<"float", number>;
  left: UniformNode<"float", number>;
  age: UniformNode<"float", number>;
}

const spot = discSpot.mul(PAST_THE_REACH);
const reach = spot.length();

/** A stem that goes around, with a leaf at each side of it, as the ones of her cape. */
function paintLeaves(ground: Coat): Coat {
  const { pairs, stem, long, wide, lean } = LEAVES;
  const along = fract(atan(spot.x, spot.y).div(FULL_TURN).add(0.5).mul(pairs))
    .mul(reach.mul(FULL_TURN / pairs))
    .sub(0.02);
  const away = reach.sub(stem).abs();
  // Each leaf leans away from the stem, so its own length and side are turned by that angle.
  const down = along.mul(Math.cos(lean)).add(away.mul(Math.sin(lean)));
  const aside = away
    .mul(Math.cos(lean))
    .sub(along.mul(Math.sin(lean)))
    .abs();
  const width = down.div(long).clamp(0, 1).mul(Math.PI).sin().mul(wide);
  const leaf = past(width.sub(aside), 0).max(ring(reach, float(stem), float(0.007)));
  const vein = past(width.mul(0.22).sub(aside), 0);

  return paintOver(paintOver(ground, paint(BONFIRE.gold), leaf), paint(BONFIRE.cream), vein);
}

/** Warm ground inside a clear border, which ends exactly where the fire works. */
function paintWarmth({ age, open, left }: Life): ReturnType<typeof createGlowPaint> {
  const warm = brushNoise(spot.mul(2.6).add(age.mul(0.25)));
  const ground = {
    color: mix(
      mix(paint(BONFIRE.forest), paint(BONFIRE.leaf), smoothstep(0.3, 1.7, warm)),
      paint(BONFIRE.gold),
      smoothstep(0.62, 0.1, reach).mul(0.85),
    ),
    opacity: step(reach, 1).mul(0.62),
  };
  // A wave goes to the border with each beat, so people see when it warms and burns.
  const beat = fract(age.div(HEARTH.secondsPerBeat));
  const wave = ring(reach, beat.sqrt(), beat.oneMinus().mul(0.03)).mul(step(reach, 1));
  const waved = paintOver(paintLeaves(ground), paint(BONFIRE.white), wave.mul(0.7));
  const { color, opacity } = paintOver(
    waved,
    paint(BONFIRE.cream),
    ring(reach, float(0.985), float(0.017)),
  );

  return createGlowPaint({
    colorNode: color,
    opacityNode: opacity.mul(step(reach, open.mul(PAST_THE_REACH))).mul(left),
  });
}

function logPlaces(): Matrix4[] {
  return Array.from({ length: LOG.layers * 2 }, (_, log) => {
    const layer = Math.floor(log / 2);
    const isAcross = layer % 2 === 1;
    const aside = (log % 2 === 0 ? 0.5 : -0.5) * LOG.apart * 2 * (1 - layer * 0.14);

    return new Matrix4()
      .makeTranslation(isAcross ? 0 : aside, LOG.thick * (1 + layer * 1.7), isAcross ? aside : 0)
      .multiply(new Matrix4().makeRotationY(isAcross ? Math.PI / 2 : 0))
      .multiply(new Matrix4().makeRotationX(Math.PI / 2));
  });
}

/** Each cross goes up at its own time, and none of them starts inside the fire. */
function raiseCrosses(crosses: Marks, { x, z, seconds }: ShownHearth, shown: number): void {
  const { count, size, rises, perSecond, near, far } = CROSSES;
  const ground = floorHeightAt({ x, z });

  crosses.start();

  for (let cross = 0; cross < count; cross += 1) {
    const risen = (seconds * perSecond + cross / count) % 1;
    const angle = cross * 2.4;
    const away = lerp(near, far, (cross * 0.37) % 1);

    crosses.put(
      [x + Math.sin(angle) * away, ground + 0.4 + risen * rises, z + Math.cos(angle) * away],
      size * Math.sin(risen * Math.PI) ** 0.6 * shown,
      FACING_CAMERA,
    );
  }

  crosses.end();
}

/** Prepares the wood that every hearth shares. */
export function createHearthMaker(): () => HearthFire {
  const log = new CylinderGeometry(LOG.thick, LOG.thick * 1.08, LOG.meters, 9);
  const bark = createToonPaint({ color: "#7a4a2b" });
  const flameShape = new PlaneGeometry(2, 2);
  const places = logPlaces();

  function createFlame(life: Life, seed: number): Mesh {
    const flame = new Mesh(
      flameShape,
      createBurnPaint({ age: life.age, seed: float(seed) }, BONFIRE_TONES),
    );

    flame.quaternion.copy(FACING_CAMERA);
    flame.renderOrder = DRAW_ORDER.effect;

    return flame;
  }

  return () => {
    const life: Life = { open: uniform(0), left: uniform(1), age: uniform(0) };
    const disc = createGroundDisc(paintWarmth(life), HEARTH.reach * PAST_THE_REACH);
    const specks = createRisingSpecks(life.age, life.left, {
      reach: HEARTH.reach,
      tones: [BONFIRE.gold, BONFIRE.white],
    });
    const wood = new Group().add(
      createOutlines(log, places),
      createInstances({ geometry: log, material: bark }, places),
    );
    const flame = createFlame(life, 3);
    const sides = SIDE_FLAMES.map((side) => ({ ...side, drawing: createFlame(life, side.seed) }));
    const fire = new Group().add(wood, flame, specks, ...sides.map(({ drawing }) => drawing));
    const crosses = createHealingCrosses(CROSSES.count);

    return {
      object: new Group().add(disc.object, fire, crosses.object),
      show({ x, z, seconds }) {
        const burnsFor = HEARTH.beats * HEARTH.secondsPerBeat;
        const open = stepOf(seconds, 0, OPENS_SECONDS);
        const left = 1 - stepOf(seconds, burnsFor, burnsFor + HEARTH.fadeSeconds);
        const beat = (seconds / HEARTH.secondsPerBeat) % 1;
        const size = FLAME.meters * open * left * (1 + 0.16 * (1 - beat) ** 3);

        life.age.value = seconds;
        life.open.value = open;
        life.left.value = left;
        disc.lay({ x, z });
        fire.position.set(x, floorHeightAt({ x, z }), z);
        wood.scale.setScalar(Math.max(open * left, 0.001));
        flame.scale.setScalar(Math.max(size, 0.001));
        flame.position.y = FLAME.rises * size + FLAME.base;

        raiseCrosses(crosses, { x, z, seconds }, open * left);

        for (const { drawing, x: aside, z: ahead, size: share } of sides) {
          drawing.scale.setScalar(Math.max(size * share, 0.001));
          drawing.position.set(aside, size * share * 0.7 + FLAME.base, ahead);
        }
      },
    };
  };
}
