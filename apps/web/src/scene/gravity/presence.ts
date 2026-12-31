import { type Action, floorHeightAt } from "@nelcota/game";
import { CylinderGeometry, Group, type InstancedMesh, MathUtils, Mesh, Object3D } from "three";
import { float, fract, mix, smoothstep, uniform, uv, vec2 } from "three/tsl";
import type { UniformNode } from "three/webgpu";

import { DRAW_ORDER } from "../drawing/draw-order";
import { brushNoise, createGlowPaint, onCircle, past } from "../drawing/paint/brush";
import { paint } from "../drawing/paint/paint";
import { ECLIPSE } from "../eclipse/eclipse-paint";
import type { StrikeEffect } from "../strikes/strike-effect";
import { createRocks } from "./rocks";

/** The stones around him lose their weight, go up as if in a screw, and disappear over his head. */
const STONES = 9;
const TALL = 2.3;
const STONE_SIZE = 0.075;
const CLOSEST = 0.7;
const FARTHEST = 1.05;
const CLIMB_PER_SECOND = 0.16;
const TURN_PER_SECOND = 0.7;

/** The lines of light turn with them. */
const LINES = 3;
const LINE_WIDTH = 0.035;

const CHANGE_PER_SECOND = 5;

/** While he does one of these, everything around him goes up faster and shines more. */
const MIGHTY: ReadonlySet<Action["kind"]> = new Set(["levitation", "collapse", "crush"]);
const MIGHTY_PACE = 2.6;

type Amount = UniformNode<"float", number>;

function createLines(age: Amount, shown: Amount): Mesh {
  const place = uv(); // y goes from 0, on the ground, to 1
  const across = fract(place.x.mul(LINES).add(place.y.mul(1.4)).sub(age.mul(0.22)))
    .sub(0.5)
    .abs();
  const around = onCircle(place.x.mul(Math.PI * 2)).mul(1.7);
  const torn = brushNoise(vec2(around.x.add(around.y), place.y.mul(2.6).sub(age.mul(0.9))));
  const width = float(LINE_WIDTH).mul(smoothstep(0.42, 0.72, torn));
  const light = past(width.sub(across), 0);
  const heart = past(width.mul(0.42).sub(across), 0);
  const object = new Mesh(
    new CylinderGeometry(0.68, 0.98, TALL, 40, 1, true).translate(0, TALL / 2, 0),
    createGlowPaint({
      colorNode: mix(paint(ECLIPSE.violet), paint(ECLIPSE.pale), heart),
      opacityNode: light
        .mul(smoothstep(0, 0.1, place.y))
        .mul(smoothstep(1, 0.6, place.y))
        .mul(shown)
        .mul(0.7),
    }),
  );

  object.renderOrder = DRAW_ORDER.effect;

  return object;
}

function placeStones(stones: InstancedMesh, each: Object3D, age: number, size: number): void {
  for (let index = 0; index < STONES; index += 1) {
    const chance = (index * 0.618) % 1;
    const height = (age * CLIMB_PER_SECOND * (0.8 + 0.5 * chance) + index / STONES) % 1;
    const angle = age * TURN_PER_SECOND + index * 2.4;
    const away = MathUtils.lerp(CLOSEST, FARTHEST, (index * 0.383) % 1);
    // It is born in the ground and it dies in the air, always from nothing.
    const life = Math.sin(height * Math.PI) ** 0.6;

    each.position.set(Math.sin(angle) * away, height * TALL, Math.cos(angle) * away);
    each.rotation.set(age * 0.9 + index, age * 0.7 + index * 2, index);
    each.scale.setScalar(STONE_SIZE * (0.45 + 0.75 * chance) * life * size + 0.0001);
    each.updateMatrix();
    stones.setMatrixAt(index, each.matrix);
  }

  stones.instanceMatrix.needsUpdate = true;
}

/** Nothing close to him weighs what it should, even when he does nothing. */
export function createPresence(): StrikeEffect {
  const age = uniform(0);
  const shown = uniform(0);
  const stones = createRocks(STONES);
  const object = new Group().add(createLines(age, shown), stones);
  const each = new Object3D();
  let pace = 1;

  return {
    object,
    show({ x, z, action }, seconds) {
      const isMighty = MIGHTY.has(action.kind);
      const wanted = isMighty ? 1 : 0.6;

      pace = MathUtils.damp(pace, isMighty ? MIGHTY_PACE : 1, CHANGE_PER_SECOND, seconds);
      age.value += seconds * pace;
      shown.value = MathUtils.damp(
        shown.value,
        action.kind === "fallen" ? 0 : wanted,
        CHANGE_PER_SECOND,
        seconds,
      );
      object.visible = shown.value > 0.02;
      object.position.set(x, floorHeightAt({ x, z }), z);
      placeStones(stones, each, age.value, Math.min(shown.value / 0.6, 1.4));
    },
  };
}
