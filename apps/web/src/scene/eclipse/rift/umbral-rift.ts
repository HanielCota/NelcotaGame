import { floorHeightAt, smoothstep as stepOf, UMBRAL_RIFT, type UmbralRift } from "@nelcota/game";
import { Group, type InstancedMesh, Object3D } from "three";
import { uniform } from "three/tsl";

import { createStones } from "../stones";
import { createRiftGround, type RiftLook } from "./rift-ground";

const STONES = 24;

/** Two shares that never repeat, so the stones come from every side and at every moment. */
const SPREAD = { time: 0.618, side: 0.7549 } as const;

const OPENS_SECONDS = 0.24;

/** At its end everything goes in, for a moment there is nothing, and then the wave comes out. */
const SHRINKS_SECONDS = 0.16;
const WAVE_FROM = UMBRAL_RIFT.implodesAfter;

/** How many times each stone falls in it, for each second, and how much it turns meanwhile. */
const FALLS_PER_SECOND = 0.55;
const FALL_RADIANS = 4.4;
const HIGHEST_METERS = 0.75;

const HEIGHT = 0.12;

export type ShownRift = UmbralRift & { seconds: number };

export interface RiftDrawing {
  object: Group;
  show: (rift: ShownRift) => void;
}

const stone = new Object3D();

/** The stones come from the border, go up and turn faster and faster until they are gone. */
function pullStones(stones: InstancedMesh, seconds: number, size: number): void {
  for (let index = 0; index < STONES; index += 1) {
    const chance = (index * SPREAD.time) % 1;
    const fallen = (chance + seconds * FALLS_PER_SECOND) % 1;
    const away = UMBRAL_RIFT.reach * 1.1 * (1 - fallen) ** 0.8 * size;
    const angle = index * SPREAD.side * Math.PI * 2 + FALL_RADIANS * fallen ** 1.6;
    const height = Math.sin(Math.PI * fallen) * HIGHEST_METERS * (0.4 + chance * 0.6);

    stone.position.set(Math.sin(angle) * away, height, Math.cos(angle) * away);
    stone.rotation.set(seconds * 3 + index, seconds * 2 * chance, index);
    stone.scale.setScalar(
      Math.max((0.6 + chance) * Math.min(fallen * 6, 1) * (1 - fallen * 0.7) * size, 0.001),
    );
    stone.updateMatrix();
    stones.setMatrixAt(index, stone.matrix);
  }

  stones.instanceMatrix.needsUpdate = true;
}

/** The hole of the umbral rift, which pulls everything around it and closes over itself. */
export function createUmbralRift(): RiftDrawing {
  const look: RiftLook = {
    age: uniform(0),
    size: uniform(0),
    pulse: uniform(1),
    wave: uniform(0),
  };
  const ground = createRiftGround(look);
  const stones = createStones(STONES);
  const object = new Group().add(ground.object, stones);

  return {
    object,
    show({ x, z, seconds }) {
      const { pulses, secondsPerPulse, closingSeconds } = UMBRAL_RIFT;
      const endsAt = pulses * secondsPerPulse;
      const closing = seconds - endsAt;
      const size =
        stepOf(seconds, 0, OPENS_SECONDS) * (1 - stepOf(closing, 0, SHRINKS_SECONDS) ** 2);

      look.age.value = seconds;
      look.size.value = size;
      // The first beat hurts half a second after it opens, and nothing beats before that.
      look.pulse.value =
        seconds < secondsPerPulse || closing > 0
          ? 1
          : (seconds % secondsPerPulse) / secondsPerPulse;
      look.wave.value = Math.min(
        Math.max((closing - WAVE_FROM) / (closingSeconds - WAVE_FROM), 0),
        1,
      );
      pullStones(stones, seconds, size);
      stones.visible = size > 0.01;
      stones.position.set(x, floorHeightAt({ x, z }) + HEIGHT, z);
      ground.lay({ x, z });
    },
  };
}
