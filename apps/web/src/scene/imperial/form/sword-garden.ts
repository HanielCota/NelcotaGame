import {
  arenaSwords,
  floorHeightAt,
  type GroundPoint,
  pointAhead,
  smoothstep as stepOf,
  SUPREME_RELEASE,
  SWORD_ARENA,
} from "@nelcota/game";
import { Euler, Group, InstancedMesh, MathUtils, Matrix4, Quaternion, Vector3 } from "three";
import { atan, float, mix, positionLocal, smoothstep, uniform, vec3 } from "three/tsl";
import type { UniformNode } from "three/webgpu";

import type { Pose } from "../../characters/pose";
import { brushNoise, createGlowPaint, onCircle, past, ring } from "../../drawing/paint/brush";
import { paint } from "../../drawing/paint/paint";
import { createGroundDisc, discSpot, type GroundDisc } from "../../eclipse/ground-disc";
import type { StrikeEffect } from "../../strikes/strike-effect";
import { createLightSword, paintSword } from "../blades/light-sword";
import { IMPERIAL } from "../imperial-paint";

const FLOOR_REACH = SWORD_ARENA.radius + 1.6;

/** The swords that come out of the floor in the great release. */
const RISING = { count: 170, closest: 1.7, farthest: 9, size: 1.7, lean: 0.12 } as const;
const RISES = { from: 0.62, to: 1.35 } as const;

/** The big ones that he may go to, and the small ones between them. */
const STANDING = { size: 2.6, small: 1.5, between: 3 } as const;
const HIDDEN_METERS = 3.4;

const FLOOR_FADE_PER_SECOND = 5;
const ARENA_CHANGE_PER_SECOND = 7;

/** With the point in the ground and the grip up, a little out of line. */
class Planter {
  private readonly turn = new Quaternion();
  private readonly angles = new Euler();
  private readonly spot = new Vector3();
  private readonly size = new Vector3();
  private readonly matrix = new Matrix4();

  plant(swords: InstancedMesh, index: number, place: GroundPoint, size: number): void {
    const lean = (key: number): number =>
      (MathUtils.seededRandom(index * 7 + key) - 0.5) * 2 * RISING.lean;

    this.angles.set(Math.PI + lean(1), MathUtils.seededRandom(index * 7 + 3) * 6.3, lean(2));
    this.spot.set(place.x, floorHeightAt(place) + size * 0.82, place.z);
    this.matrix.compose(this.spot, this.turn.setFromEuler(this.angles), this.size.setScalar(size));
    swords.setMatrixAt(index, this.matrix);
  }
}

/** Spread evenly, from the ones around him to the border of the floor. */
function placesAround(middle: GroundPoint): GroundPoint[] {
  const { count, closest, farthest } = RISING;

  return Array.from({ length: count }, (_, index) => {
    const share = Math.sqrt((index + 0.5) / count);

    return pointAhead(middle, index * 2.39996, closest + (farthest - closest) * share);
  });
}

function placesOfArena(middle: GroundPoint): { place: GroundPoint; size: number }[] {
  const big = arenaSwords(middle).map((place) => ({ place, size: STANDING.size }));
  const all = SWORD_ARENA.swords * STANDING.between;
  const small = Array.from({ length: all }, (_, index) => index)
    .filter((index) => index % STANDING.between !== 0)
    .map((index) => ({
      place: pointAhead(middle, (index / all) * Math.PI * 2, SWORD_ARENA.radius + 0.5),
      size: STANDING.small,
    }));

  return [...big, ...small];
}

/** Swords that wait under the ground until `risen` brings them up. */
function createBuried(count: number, risen: UniformNode<"float", number>): InstancedMesh {
  const swords = new InstancedMesh(
    createLightSword(),
    createGlowPaint({
      transparent: false,
      depthWrite: true,
      positionNode: positionLocal.add(vec3(0, risen.oneMinus().mul(-HIDDEN_METERS), 0)),
      colorNode: paintSword(),
    }),
    count,
  );

  swords.frustumCulled = false;

  return swords;
}

/** Flowers of light, one inside the other, on a golden mirror with a border that burns. */
function createFloor(
  age: UniformNode<"float", number>,
  opened: UniformNode<"float", number>,
): GroundDisc {
  const far = discSpot.length();
  const angle = atan(discSpot.x, discSpot.y);
  const inside = opened.sub(far);
  const flower = (petals: number, turn: number, size: number) =>
    angle
      .mul(petals / 2)
      .add(age.mul(turn))
      .cos()
      .abs()
      .mul(size * 0.36)
      .add(size * 0.64);
  const [big, small] = [flower(12, 0.12, 0.86), flower(8, -0.18, 0.46)];
  const lines = ring(far, big, float(0.007)).max(ring(far, small, float(0.007)));
  const border = past(
    float(0.05)
      .sub(inside)
      .add(brushNoise(onCircle(angle).mul(6).add(age)).sub(0.5).mul(0.06)),
    0,
  );
  const light = past(big.sub(far), 0)
    .mul(0.12)
    .add(past(small.sub(far), 0).mul(0.14))
    .add(0.16);

  return createGroundDisc(
    createGlowPaint({
      colorNode: mix(
        mix(paint(IMPERIAL.gold), paint(IMPERIAL.cream), past(small.sub(far), 0).mul(0.6)),
        paint(IMPERIAL.white),
        lines.max(border.mul(0.7)),
      ),
      opacityNode: past(inside, 0)
        .mul(lines.mul(0.8).max(border.mul(0.9)).max(light))
        .mul(smoothstep(0, 0.15, opened)),
    }),
    FLOOR_REACH,
  );
}

/** One of the two things that grow in the garden. It tells its middle while it is there. */
interface Growth {
  readonly object: InstancedMesh;
  readonly show: (pose: Pose, seconds: number) => GroundPoint | null;
}

/** Hundreds of swords that rise around him, just before they become leaves. */
function createRisingSwords(planter: Planter): Growth {
  const risen = uniform(0);
  const object = createBuried(RISING.count, risen);
  let middle: GroundPoint | null = null;

  function plantAround({ x, z }: GroundPoint): GroundPoint {
    const place = { x, z };

    placesAround(place).forEach((spot, index) => {
      planter.plant(object, index, spot, RISING.size * (0.75 + (index % 5) * 0.11));
    });
    object.instanceMatrix.needsUpdate = true;

    return place;
  }

  return {
    object,
    show(pose) {
      const { action, actionSeconds: seconds } = pose;
      const isReleasing = action.kind === "supremeRelease" && seconds >= SUPREME_RELEASE.sinksAt;

      if (!isReleasing || seconds >= SUPREME_RELEASE.opensAt) {
        object.visible = false;
        middle = null;

        return null;
      }

      middle ??= plantAround(pose);
      risen.value = stepOf(seconds, RISES.from, RISES.to);
      object.visible = seconds > RISES.from;

      return middle;
    },
  };
}

/** The circle of swords of the arena, which sinks when it is over. */
function createStandingSwords(planter: Planter): Growth {
  const stood = uniform(0);
  const object = createBuried(SWORD_ARENA.swords * STANDING.between, stood);
  let middle: GroundPoint | null = null;

  function plantCircle(arena: GroundPoint): void {
    stood.value = 0;
    middle = arena;
    placesOfArena(arena).forEach(({ place, size }, index) => {
      planter.plant(object, index, place, size);
    });
    object.instanceMatrix.needsUpdate = true;
  }

  return {
    object,
    show({ form }, seconds) {
      const arena = form?.arena ?? null;

      if (arena !== null && (arena.x !== middle?.x || arena.z !== middle.z)) {
        plantCircle(arena);
      }

      stood.value = MathUtils.damp(
        stood.value,
        arena === null ? 0 : 1,
        ARENA_CHANGE_PER_SECOND,
        seconds,
      );
      object.visible = stood.value > 0.02;

      if (!object.visible) {
        middle = null;
      }

      return arena;
    },
  };
}

/** The golden floor with hundreds of swords that opens the garden, and the circle of the arena. */
export function createSwordGarden(): StrikeEffect {
  const age = uniform(0);
  const opened = uniform(0);
  const planter = new Planter();
  const floor = createFloor(age, opened);
  const rising = createRisingSwords(planter);
  const standing = createStandingSwords(planter);

  return {
    object: new Group().add(floor.object, rising.object, standing.object),
    show(pose, seconds) {
      const middle = rising.show(pose, seconds) ?? standing.show(pose, seconds);

      age.value += seconds;
      opened.value = MathUtils.damp(
        opened.value,
        middle === null ? 0 : 1,
        FLOOR_FADE_PER_SECOND,
        seconds,
      );
      floor.object.visible = opened.value > 0.03;

      if (middle !== null) {
        floor.lay(middle);
      }
    },
  };
}
