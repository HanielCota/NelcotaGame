import { MathUtils, Vector3 } from "three";
import {
  attribute,
  cos,
  float,
  hash,
  instanceIndex,
  mix,
  positionGeometry,
  rotate,
  sin,
  uniform,
  vec3,
} from "three/tsl";
import { InstancedMesh, type Node, type UniformNode } from "three/webgpu";

import { createGlowPaint } from "../../drawing/paint/brush";
import { paint } from "../../drawing/paint/paint";
import { createBlossomPetal } from "../../drawing/shapes/petal";
import { BLOSSOM } from "../imperial-paint";

const FULL_TURN = Math.PI * 2;

/** The petal is 0.3 meters long, and the camera is far. */
const LEAF_SIZE = 1.05;

/** How the leaves that turn around a place are now. */
export interface Swirl {
  readonly middle: Vector3;
  readonly radius: number;
  /** From the lowest leaf to the highest one, for a swirl that is not a ball. */
  readonly height: number;
  /** Turns of the leaves, compared with the calmest ones. */
  readonly pace: number;
  /** From 0 to 1, how many of them are seen. */
  readonly share: number;
  /** From 0, a column that stands on the middle, to 1, a ball around it. */
  readonly roundness: number;
}

const SHAPE_CHANGE_PER_SECOND = 6;

/** The last leaves take this long to get to where the first ones already are. */
const LATE_PER_SECOND = 5;

/** Farther than this the leaves do not fly there: they appear there. */
const JUMP_METERS = 18;

type Amount = UniformNode<"float", number>;

interface Shape {
  age: Amount;
  radius: Amount;
  height: Amount;
  share: Amount;
  roundness: Amount;
}

function chanceOf(seed: number): Node<"float"> {
  return hash(float(instanceIndex).add(seed));
}

/** Where a leaf is, from the middle of the swirl. */
function placeLeaf({ age, radius, height, roundness }: Shape, angle: Node<"float">): Node<"vec3"> {
  const [high, far] = [chanceOf(311), chanceOf(701)];
  const around = vec3(sin(angle), 0, cos(angle));
  const bob = sin(age.mul(1.3).add(high.mul(40))).mul(0.14);
  const column = around
    .mul(radius)
    .mul(far.sqrt().mul(0.55).add(0.45))
    .add(vec3(0, high.mul(height).add(bob), 0));
  const up = high.mul(2).sub(1);
  const ring = up.mul(up).oneMinus().max(0).sqrt();
  const ball = around
    .mul(ring)
    .add(vec3(0, up, 0))
    .mul(radius)
    .mul(far.mul(0.22).add(0.82));

  return mix(column, ball, roundness);
}

export interface LeafSwirl {
  readonly object: InstancedMesh;
  /** Goes to the new shape little by little, as leaves do. */
  readonly follow: (swirl: Swirl, seconds: number) => void;
}

/** Many pink petals that turn around a place. The card alone moves them. */
export function createLeafSwirl(count: number): LeafSwirl {
  const age = uniform(0);
  const shape: Shape = {
    age,
    radius: uniform(0.5),
    height: uniform(1),
    share: uniform(0),
    roundness: uniform(0),
  };
  const middle = uniform(new Vector3());
  const late = uniform(new Vector3());
  const chance = chanceOf(0);
  const order = chanceOf(977);
  const angle = chance.mul(FULL_TURN).add(age.mul(order.mul(0.6).add(0.7)));
  const tumble = age.mul(chance.mul(3).add(1.5)).add(order.mul(40));
  const size = shape.share.sub(order).mul(9).clamp(0, 1).mul(chance.mul(0.7).add(0.65));
  const leaf = rotate(
    positionGeometry.mul(size).mul(LEAF_SIZE),
    vec3(tumble, angle.add(Math.PI / 2), tumble.mul(0.6)),
  );
  const tone = mix(
    mix(paint(BLOSSOM.rose), paint(BLOSSOM.pink), order.mul(3).clamp(0, 1)),
    paint(BLOSSOM.pale),
    chance.sub(0.62).mul(6).clamp(0, 1),
  );
  const object = new InstancedMesh(
    createBlossomPetal(),
    createGlowPaint({
      transparent: false,
      depthWrite: true,
      positionNode: leaf.add(placeLeaf(shape, angle)).add(mix(middle, late, order)),
      colorNode: tone.mul(attribute<"vec3">("color", "vec3").mul(0.6).add(0.4)),
    }),
    count,
  );

  object.frustumCulled = false; // the paint decides where each leaf is

  return {
    object,
    follow(swirl, seconds) {
      const change = (now: number, wanted: number): number =>
        MathUtils.damp(now, wanted, SHAPE_CHANGE_PER_SECOND, seconds);
      const isNew = shape.share.value < 0.01 || middle.value.distanceTo(swirl.middle) > JUMP_METERS;

      if (isNew) {
        late.value.copy(swirl.middle);
        shape.radius.value = swirl.radius * 0.4;
      }

      middle.value.copy(swirl.middle);
      late.value.lerp(swirl.middle, 1 - Math.exp(-LATE_PER_SECOND * seconds));
      age.value += seconds * swirl.pace;
      shape.radius.value = change(shape.radius.value, swirl.radius);
      shape.height.value = change(shape.height.value, swirl.height);
      shape.share.value = change(shape.share.value, swirl.share);
      shape.roundness.value = change(shape.roundness.value, swirl.roundness);
      object.visible = shape.share.value > 0.01;
    },
  };
}
