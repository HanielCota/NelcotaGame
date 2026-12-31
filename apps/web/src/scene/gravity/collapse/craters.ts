import { CRUSH, floorHeightAt, type GroundPoint } from "@nelcota/game";
import { Group, Object3D } from "three";
import { atan, float, mix, smoothstep, uniform } from "three/tsl";
import type { UniformNode } from "three/webgpu";

import { brushNoise, createGlowPaint, past, ring } from "../../drawing/paint/brush";
import { paint } from "../../drawing/paint/paint";
import { aroundMiddle, drawArms, ECLIPSE, paintOver } from "../../eclipse/eclipse-paint";
import { createGroundDisc, discSpot, type GroundDisc } from "../../eclipse/ground-disc";
import { createRocks } from "../rocks";

const LASTS_SECONDS = 5;
const FADES_FROM = 0.72;
const COUNT = 2;

/** The cracks go farther than the hole. In shares of the drawing. */
const REACH_METERS = CRUSH.reach * 1.35;
const HOLE = 0.6;

const ROCKS = 15;
const ROCK_JUMPS_FOR = 0.09;

interface Crater {
  object: Group;
  open: (place: GroundPoint) => void;
  show: (seconds: number) => void;
}

/** A hole in the ground whose cracks still shine. */
function createHole(age: UniformNode<"float", number>): GroundDisc {
  const spot = discSpot;
  const far = spot.length();
  const rough = brushNoise(aroundMiddle(spot, 2.2)).sub(0.5);
  const border = rough.mul(0.14).add(HOLE);
  const hot = smoothstep(0, 0.75, age).oneMinus();
  const bent = atan(spot.x, spot.y)
    .cos()
    .mul(0.4)
    .add(brushNoise(spot.mul(5)).mul(0.5));
  const lines = drawArms(spot, { arms: 13, twist: 0.12, turned: bent });
  const thin = smoothstep(1, 0.25, far).mul(0.13);
  const cracks = past(lines.sub(thin.oneMinus()), 0).mul(smoothstep(0.16, 0.26, far));
  const inside = past(border.sub(far), 0);
  const ground = {
    color: mix(paint(ECLIPSE.black), paint(ECLIPSE.ink), smoothstep(0.05, HOLE, far)),
    opacity: inside.mul(0.9).max(cracks),
  };
  const heart = smoothstep(0.36, 0, far).mul(hot);
  const deep = paintOver(ground, paint(ECLIPSE.violet), heart.mul(0.85));
  const lit = paintOver(
    deep,
    mix(paint(ECLIPSE.violet), paint(ECLIPSE.light), hot),
    cracks.mul(hot.mul(0.8).add(0.2)),
  );
  const { color, opacity } = paintOver(
    lit,
    mix(paint(ECLIPSE.deep), paint(ECLIPSE.pale), hot),
    ring(far, border, float(0.016)),
  );
  const left = smoothstep(FADES_FROM, 1, age).oneMinus();

  return createGroundDisc(
    createGlowPaint({ colorNode: color, opacityNode: opacity.mul(left) }),
    REACH_METERS,
  );
}

/** The hole, and the stones that jumped to its border. */
function createCrater(): Crater {
  const age = uniform(1);
  const disc = createHole(age);
  const rocks = createRocks(ROCKS);
  const object = new Group().add(disc.object, rocks);
  const each = new Object3D();
  let middle: GroundPoint = { x: 0, z: 0 };

  function placeRocks(): void {
    const jump = Math.min(age.value / ROCK_JUMPS_FOR, 1);
    const sunk = Math.max((age.value - FADES_FROM) / (1 - FADES_FROM), 0);

    for (let index = 0; index < ROCKS; index += 1) {
      const chance = (index * 0.618) % 1;
      const angle = (index / ROCKS) * Math.PI * 2 + chance;
      const away = REACH_METERS * HOLE * (0.92 + chance * 0.4) * jump;
      const place = { x: middle.x + Math.sin(angle) * away, z: middle.z + Math.cos(angle) * away };
      const size = 0.14 + chance * 0.3;
      const high = 4 * jump * (1 - jump) * (0.8 + chance * 1.6) + size * (0.25 - sunk * 2);

      each.position.set(place.x, floorHeightAt(place) + high, place.z);
      each.rotation.set(jump * 5 + index, angle, index * 2);
      each.scale.setScalar(size);
      each.updateMatrix();
      rocks.setMatrixAt(index, each.matrix);
    }

    rocks.instanceMatrix.needsUpdate = true;
  }

  return {
    object,
    open(place) {
      age.value = 0;
      middle = { x: place.x, z: place.z };
      disc.lay(middle);
    },
    show(seconds) {
      object.visible = age.value < 1;

      if (object.visible) {
        placeRocks();
        age.value += seconds / LASTS_SECONDS;
      }
    },
  };
}

/** What the great skill leaves on the ground for a while. */
export class Craters {
  readonly object = new Group();
  private readonly craters = Array.from({ length: COUNT }, createCrater);
  private next = 0;

  constructor() {
    this.object.add(...this.craters.map(({ object }) => object));
  }

  open(place: GroundPoint): void {
    this.craters[this.next]?.open(place);
    this.next = (this.next + 1) % COUNT;
  }

  show(seconds: number): void {
    for (const crater of this.craters) {
      crater.show(seconds);
    }
  }
}
