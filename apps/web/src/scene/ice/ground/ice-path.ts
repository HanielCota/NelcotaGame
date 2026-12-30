import { ARROWS, floorHeightAt, type GroundPoint, smoothstep } from "@nelcota/game";
import { type BufferGeometry, Group, MathUtils, type Object3D } from "three";

import type { ShownArrow } from "../../arrows/flying-arrow";
import { createCrystals } from "../crystal";
import { createHardIce } from "../ice-paint";

const TUFTS = 40; // two arrows of the winter at the same time
const METERS_BETWEEN = 0.85;
const ASIDE_METERS = 0.55;
const GROW_SECONDS = 0.1;
const STAY_SECONDS = 0.75;
const SINK_SECONDS = 0.3;

interface Tuft {
  object: Group;
  size: number;
  seconds: number;
}

export interface IcePath {
  object: Object3D;
  show: (arrows: readonly ShownArrow[], seconds: number) => void;
}

function createTuftShape(): BufferGeometry {
  return createCrystals([
    { radius: 0.2, height: 1.15, lean: 0.1 },
    { radius: 0.15, height: 0.8, angle: 1.1, away: 0.17, lean: 0.55 },
    { radius: 0.14, height: 0.7, angle: 3.2, away: 0.16, lean: 0.6 },
    { radius: 0.12, height: 0.6, angle: 5.1, away: 0.18, lean: 0.7 },
  ]);
}

/** The place of a tuft, this far behind the arrow. One goes to each side, in turns. */
function besideWay(arrow: GroundPoint, heading: number, behind: number, tuft: number): GroundPoint {
  const aside = tuft % 2 === 0 ? ASIDE_METERS : -ASIDE_METERS;

  return {
    x: arrow.x - Math.sin(heading) * behind + Math.cos(heading) * aside,
    z: arrow.z - Math.cos(heading) * behind - Math.sin(heading) * aside,
  };
}

/** The ground freezes behind the arrow of the winter, in crystals to both sides of its way. */
export function createIcePath(): IcePath {
  const shape = createTuftShape();
  const object = new Group();
  const tufts = Array.from({ length: TUFTS }, (): Tuft => {
    const tuft = { object: createHardIce(shape), size: 1, seconds: Infinity };

    object.add(tuft.object);

    return tuft;
  });
  /** How many tufts each arrow already left. */
  const left = new Map<string, number>();
  let next = 0;

  const plant = ({ x, z }: GroundPoint, turn: number): void => {
    const tuft = tufts[next];

    next = (next + 1) % TUFTS;

    if (tuft === undefined) {
      return;
    }

    tuft.seconds = 0;
    tuft.size = 0.75 + Math.abs(Math.sin(turn * 7)) * 0.6;
    tuft.object.position.set(x, floorHeightAt({ x, z }), z);
    tuft.object.rotation.y = turn * 2.4;
  };

  const follow = ({ id, kind, x, z, heading, seconds }: ShownArrow): void => {
    const flown = seconds * ARROWS[kind].metersPerSecond;
    const reached = Math.floor(flown / METERS_BETWEEN);

    // From where the last picture stopped, because the arrow is faster than the pictures.
    for (let tuft = left.get(id) ?? 1; tuft <= reached; tuft += 1) {
      plant(besideWay({ x, z }, heading, flown - tuft * METERS_BETWEEN, tuft), tuft);
    }

    left.set(id, Math.max(reached + 1, left.get(id) ?? 1));
  };

  return {
    object,
    show(arrows, seconds) {
      const winter = arrows.filter(({ kind }) => kind === "winterArrow");

      for (const arrow of winter) {
        follow(arrow);
      }

      for (const id of left.keys()) {
        if (!winter.some((arrow) => arrow.id === id)) {
          left.delete(id);
        }
      }

      for (const tuft of tufts) {
        const { seconds: age, size } = tuft;
        const grown =
          smoothstep(age, 0, GROW_SECONDS) *
          (1 - smoothstep(age, STAY_SECONDS, STAY_SECONDS + SINK_SECONDS));

        tuft.object.visible = age < STAY_SECONDS + SINK_SECONDS;
        tuft.object.scale.setScalar(MathUtils.lerp(0.05, size, grown));
        tuft.seconds += seconds;
      }
    },
  };
}
