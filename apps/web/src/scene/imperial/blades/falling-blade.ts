import { floorHeightAt, smoothstep as stepOf } from "@nelcota/game";
import { Group, MathUtils, Mesh, PlaneGeometry } from "three";
import { mix, smoothstep, uniform, uv } from "three/tsl";

import { DRAW_ORDER } from "../../drawing/draw-order";
import { createGlowPaint, past } from "../../drawing/paint/brush";
import { paint } from "../../drawing/paint/paint";
import { FACING_CAMERA } from "../../view/camera";
import { IMPERIAL } from "../imperial-paint";
import type { Lasting } from "./lasting";
import { createLightSword, createSwordPaint } from "./light-sword";

const SWORD_SIZE = 2.7;
const STAYS_SECONDS = 0.7;
const FADES_SECONDS = 0.2;
const STREAK_SECONDS = 0.24;
const STREAK = { wide: 0.55, tall: 9 } as const;

/** Each sword falls a little beside the one before it. */
const SPREAD = 0.9;
const LEAN = 0.35;

/** A sword that has just fallen from the sky, with the light of its way still in the air. */
export function createFallingBlade(): Lasting {
  const left = uniform(1);
  const place = uv();
  const aside = place.x.sub(0.5).abs().mul(2);
  const inside = left
    .mul(smoothstep(0, 0.12, place.y))
    .mul(place.y.oneMinus())
    .sub(aside);
  const sword = new Mesh(createLightSword(), createSwordPaint());
  const streak = new Mesh(
    new PlaneGeometry(STREAK.wide, STREAK.tall).translate(0, STREAK.tall / 2, 0),
    createGlowPaint({
      colorNode: mix(paint(IMPERIAL.gold), paint(IMPERIAL.white), past(inside, 0.3)),
      opacityNode: past(inside, 0).mul(0.9),
    }),
  );
  const object = new Group().add(sword, streak);
  let turn = 0;

  streak.quaternion.copy(FACING_CAMERA);
  streak.renderOrder = DRAW_ORDER.effect;
  sword.position.y = SWORD_SIZE * 0.85;

  return {
    object,
    seconds: STAYS_SECONDS + FADES_SECONDS,
    lay({ to }) {
      turn += 2.39996;

      const spot = {
        x: to.x + Math.sin(turn) * SPREAD * MathUtils.seededRandom(),
        z: to.z + Math.cos(turn) * SPREAD * MathUtils.seededRandom(),
      };

      object.position.set(spot.x, floorHeightAt(spot), spot.z);
      sword.rotation.set(Math.PI + Math.cos(turn) * LEAN, turn, Math.sin(turn) * LEAN);
    },
    show(age) {
      left.value = 1 - stepOf(age, 0, STREAK_SECONDS);
      streak.visible = age < STREAK_SECONDS;
      sword.scale.setScalar(
        SWORD_SIZE * Math.max(1 - stepOf(age, STAYS_SECONDS, STAYS_SECONDS + FADES_SECONDS), 0.001),
      );
    },
  };
}
