import { EMPEROR, floorHeightAt } from "@nelcota/game";
import { DoubleSide, Group, InstancedMesh, MathUtils, Mesh, Object3D, PlaneGeometry } from "three";
import { atan, float, mix, positionGeometry, smoothstep, uniform, uv, vec2 } from "three/tsl";
import type { UniformNode } from "three/webgpu";

import type { Pose } from "../../characters/pose";
import { DRAW_ORDER } from "../../drawing/draw-order";
import { brushNoise, createGlowPaint, onCircle, past, ring } from "../../drawing/paint/brush";
import { paint } from "../../drawing/paint/paint";
import type { StrikeEffect } from "../../strikes/strike-effect";
import { IMPERIAL } from "../imperial-paint";

/** Two rows of feathers in each wing: the long ones, and the short ones over them. */
const ROWS = [
  { feathers: 9, longest: 3.5, shortest: 1.5, highest: 1.15, lowest: -0.75, width: 0.62 },
  { feathers: 7, longest: 1.9, shortest: 0.9, highest: 1.2, lowest: -0.6, width: 0.5 },
] as const;
const FEATHERS = ROWS.reduce((sum, { feathers }) => sum + feathers, 0) * 2;

/** From the feet, where the wings are born. In meters. */
const ROOT = { aside: 0.16, up: 2.05, behind: -0.32 } as const;

/** They go back from the shoulders, in radians. */
const SWEEP = 0.45;
const BEATS_PER_SECOND = 2.2;
const BEAT = 0.1;
const OPENS_PER_SECOND = 7;
const FLOAT_METERS = 0.3;
const HALO_METERS = 1.5;
/** The wings start to open a little before the last sword is his. */
const EARLY_SECONDS = 0.35;

/** A long feather of light from its root, at y 0, to its point. */
function createFeathers(shown: UniformNode<"float", number>): InstancedMesh {
  const place = uv();
  const aside = place.x.sub(0.5).abs().mul(2);
  const width = place.y
    .max(0.0001)
    .pow(0.45)
    .mul(smoothstep(1, 0.55, place.y));
  const torn = brushNoise(vec2(place.x.mul(3), place.y.mul(5))).sub(0.5);
  const inside = width.sub(aside).add(torn.mul(0.22).mul(place.y));
  const spine = past(float(0.07).sub(aside), 0).mul(smoothstep(0.9, 0.6, place.y));
  const feathers = new InstancedMesh(
    new PlaneGeometry(1, 1).translate(0, 0.5, 0),
    createGlowPaint({
      side: DoubleSide,
      colorNode: mix(
        mix(paint(IMPERIAL.gold), paint(IMPERIAL.cream), past(inside, 0.22)),
        paint(IMPERIAL.white),
        past(inside, 0.45).max(spine),
      ),
      opacityNode: past(inside, 0).mul(shown).mul(0.94),
    }),
    FEATHERS,
  );

  feathers.renderOrder = DRAW_ORDER.effect;
  feathers.frustumCulled = false;

  return feathers;
}

/** The circle of light behind him, with rays that turn slowly. */
function createHalo(age: UniformNode<"float", number>, shown: UniformNode<"float", number>): Mesh {
  const spot = positionGeometry.xy;
  const far = spot.length();
  const angle = atan(spot.x, spot.y).add(age.mul(0.35));
  const rays = angle.mul(12).cos().mul(0.5).add(0.5);
  const flame = brushNoise(onCircle(angle).mul(4).add(vec2(0, age))).sub(0.5);
  const light = ring(far, float(0.62), float(0.045)).max(ring(far, float(0.5), float(0.012)));
  const burst = past(rays.mul(0.24).add(0.68).add(flame.mul(0.1)).sub(far), 0).mul(past(far, 0.7));
  const object = new Mesh(
    new PlaneGeometry(2, 2),
    createGlowPaint({
      colorNode: mix(paint(IMPERIAL.gold), paint(IMPERIAL.white), light),
      opacityNode: light
        .max(burst.mul(0.85))
        .max(past(float(0.62).sub(far), 0).mul(0.16))
        .mul(shown),
    }),
  );

  object.renderOrder = DRAW_ORDER.effect;
  object.scale.setScalar(HALO_METERS);
  object.position.set(0, ROOT.up + 0.25, ROOT.behind - 0.12);

  return object;
}

function placeFeathers(feathers: InstancedMesh, each: Object3D, age: number, opened: number): void {
  let index = 0;

  for (const { feathers: count, longest, shortest, highest, lowest, width } of ROWS) {
    for (const side of [-1, 1]) {
      for (let feather = 0; feather < count; feather += 1) {
        const share = feather / (count - 1);
        const beat = Math.sin(age * BEATS_PER_SECOND - share * 1.4) * BEAT;
        const angle = MathUtils.lerp(highest, lowest, share) * opened + 1.3 * (1 - opened) + beat;
        const length = MathUtils.lerp(longest, shortest, share ** 1.4) * opened;

        each.position.set(ROOT.aside * side, ROOT.up - share * 0.35, ROOT.behind - index * 0.004);
        each.rotation.set(0, SWEEP * side, (angle - Math.PI / 2) * side, "YXZ");
        each.scale.set(width, Math.max(length, 0.001), 1);
        each.updateMatrix();
        feathers.setMatrixAt(index, each.matrix);
        index += 1;
      }
    }
  }

  feathers.instanceMatrix.needsUpdate = true;
}

function hasWings({ form, action, actionSeconds }: Pose): boolean {
  return (
    form?.stage === "emperor" ||
    (action.kind === "emperorRise" && actionSeconds > EMPEROR.opensAt - EARLY_SECONDS)
  );
}

/** Two enormous wings of energy and a circle of light, for as long as he holds the last sword. */
export function createEmperorWings(): StrikeEffect {
  const age = uniform(0);
  const shown = uniform(0);
  const feathers = createFeathers(shown);
  const object = new Group().add(createHalo(age, shown), feathers);
  const each = new Object3D();

  return {
    object,
    show(pose, seconds) {
      age.value += seconds;
      shown.value = MathUtils.damp(shown.value, hasWings(pose) ? 1 : 0, OPENS_PER_SECOND, seconds);
      object.visible = shown.value > 0.02;

      if (!object.visible) {
        return;
      }

      object.position.set(pose.x, floorHeightAt(pose) + FLOAT_METERS, pose.z);
      object.rotation.y = pose.heading;
      placeFeathers(feathers, each, age.value, shown.value);
    },
  };
}
