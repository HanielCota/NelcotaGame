import { CRUCIFIXION, floorHeightAt, LIGHT_PRISON, smoothstep as stepOf } from "@nelcota/game";
import { BoxGeometry, InstancedMesh, Object3D } from "three";
import { mix, positionGeometry, step } from "three/tsl";

import { createGlowPaint } from "../../drawing/paint/brush";
import { paint } from "../../drawing/paint/paint";
import { IMPERIAL } from "../imperial-paint";
import type { Lasting } from "./lasting";
import { createLightSword, createSwordPaint } from "./light-sword";

const BARS = 6;
const BAR = { long: 1.9, tall: 0.3, thick: 0.09 } as const;
const BAR_HEIGHT = 1.35;
const FROM_METERS = 4.5;
const CLOSES_SECONDS = 0.13;
const FADES_SECONDS = 0.25;

const SWORDS = 4;
const SWORD_SIZE = 2.1;
/** From above and from the sides, in radians from the ground. */
const SWORD_SLOPE = 0.62;

/** Where each piece starts, how it looks to the middle, and how long it stays. */
interface Closing {
  readonly count: number;
  readonly from: number;
  /** From the middle to the origin of each piece, when it is closed. */
  readonly rest: number;
  readonly lasts: number;
  readonly place: (each: Object3D, turn: number, away: number) => void;
}

/** Pieces that come from all around at once, stay, and get thin until they are gone. */
function createClosing(pieces: InstancedMesh, closing: Closing): Lasting {
  const { count, from, rest, lasts, place } = closing;
  const each = new Object3D();

  each.rotation.order = "YXZ";
  pieces.frustumCulled = false;

  return {
    object: pieces,
    seconds: lasts + FADES_SECONDS,
    lay({ to }) {
      pieces.position.set(to.x, floorHeightAt(to), to.z);
    },
    show(age) {
      const closed = stepOf(age, 0, CLOSES_SECONDS);
      const left = 1 - stepOf(age, lasts, lasts + FADES_SECONDS);

      for (let index = 0; index < count; index += 1) {
        place(each, ((index + 0.5) / count) * Math.PI * 2, from + (rest - from) * closed);
        each.scale.multiplyScalar(Math.max(left, 0.001));
        each.updateMatrix();
        pieces.setMatrixAt(index, each.matrix);
      }

      pieces.instanceMatrix.needsUpdate = true;
    },
  };
}

/** Six wide bars of light that stop the body in the middle of them. */
export function createLightPrison(): Lasting {
  const isBorder = step(BAR.tall * 0.36, positionGeometry.y.abs()).max(
    step(BAR.long * 0.47, positionGeometry.z.abs()),
  );
  const bars = new InstancedMesh(
    new BoxGeometry(BAR.thick, BAR.tall, BAR.long),
    createGlowPaint({
      transparent: false,
      depthWrite: true,
      colorNode: mix(paint(IMPERIAL.white), paint(IMPERIAL.gold), isBorder),
    }),
    BARS,
  );

  return createClosing(bars, {
    count: BARS,
    from: FROM_METERS,
    rest: 0.3 + BAR.long / 2,
    lasts: LIGHT_PRISON.holdsFor,
    place(each, turn, away) {
      each.position.set(Math.sin(turn) * away, BAR_HEIGHT, Math.cos(turn) * away);
      each.rotation.set(0, turn, 0);
      each.scale.set(1, 1, 1);
    },
  });
}

/** Four swords that go into the same place, each one from its side. */
export function createCrucifixion(): Lasting {
  const swords = new InstancedMesh(createLightSword(), createSwordPaint(), SWORDS);

  return createClosing(swords, {
    count: SWORDS,
    from: 7,
    rest: SWORD_SIZE * 0.95,
    lasts: CRUCIFIXION.holdsFor,
    place(each, turn, away) {
      const aside = Math.cos(SWORD_SLOPE) * away;

      each.position.set(
        Math.sin(turn) * aside,
        0.7 + Math.sin(SWORD_SLOPE) * away,
        Math.cos(turn) * aside,
      );
      // The point looks to the middle, and down.
      each.rotation.set(-Math.PI / 2 - SWORD_SLOPE, turn, 0);
      each.scale.setScalar(SWORD_SIZE);
    },
  });
}
