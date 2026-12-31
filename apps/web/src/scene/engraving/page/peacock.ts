import { floorHeightAt, type GroundPoint, smoothstep as stepOf } from "@nelcota/game";
import { Group, InstancedMesh, Matrix4, Mesh, PlaneGeometry, type Texture, Vector3 } from "three";
import {
  cameraPosition,
  float,
  instanceIndex,
  mix,
  positionGeometry,
  rotate,
  uniform,
  vec2,
  vec3,
} from "three/tsl";
import type { MeshLambertNodeMaterial, Node, UniformNode } from "three/webgpu";

import { createFlatPaint } from "../../drawing/paint/toon";

const BODY = { width: 2.7, height: 4.05 } as const;
const FEATHER = { width: 1.75, height: 3.3 } as const;
const FEATHERS = 13;

/** Where the feathers leave the body, and how far the last one goes to each side, in radians. */
const ROOT_METERS = 1.45;
const WIDEST = 1.75;

const OPENS_SECONDS = 0.42;

/** Then it lies down, and what it was goes on as the page. */
const FOLDS_AT = 1.25;
const FOLDS_SECONDS = 0.3;

interface Stand {
  readonly place: UniformNode<"vec3", Vector3>;
  /** From 0, lying on the ground, to 1. */
  readonly up: UniformNode<"float", number>;
}

/** Stands a flat drawing on its feet, always turned to who looks. */
function turnToCamera(flat: Node<"vec2">, back: number, { place, up }: Stand): Node<"vec3"> {
  const away = cameraPosition
    .sub(place)
    .mul(vec3(1, 0, 1))
    .normalize();
  const right = vec3(away.z, 0, away.x.negate());

  return right
    .mul(flat.x)
    .add(vec3(0, flat.y.mul(up), 0))
    .sub(away.mul(back));
}

function createPaperPaint(picture: Texture): MeshLambertNodeMaterial {
  return createFlatPaint({
    map: picture,
    alphaTest: 0.5,
    emissive: "#ffffff",
    emissiveMap: picture,
    emissiveIntensity: 0.3,
  });
}

function createTail(picture: Texture, opened: Node<"float">, stand: Stand): InstancedMesh {
  const feathers = createPaperPaint(picture);
  const side = float(instanceIndex)
    .div(FEATHERS - 1)
    .mul(2)
    .sub(1);
  const flat = rotate(
    positionGeometry.xy.add(vec2(0, FEATHER.height / 2)),
    side.mul(mix(0.05, WIDEST, opened)).negate(),
  );

  feathers.positionNode = turnToCamera(flat.add(vec2(0, ROOT_METERS)), 0.12, stand).sub(
    vec3(0, side.abs().mul(0.04), 0),
  );

  const tail = new InstancedMesh(
    new PlaneGeometry(FEATHER.width, FEATHER.height),
    feathers,
    FEATHERS,
  );

  for (let index = 0; index < FEATHERS; index += 1) {
    tail.setMatrixAt(index, new Matrix4());
  }

  return tail;
}

export interface Peacock {
  object: Group;
  show: (place: GroundPoint, seconds: number) => void;
}

/** Makes peacocks that open the tail over a place, and lie down on it as its page. */
export function createPeacockMaker(body: Texture, feather: Texture): () => Peacock {
  return () => {
    const stand: Stand = { place: uniform(new Vector3()), up: uniform(1) };
    const opened = uniform(0);
    const bodyPaint = createPaperPaint(body);

    bodyPaint.positionNode = turnToCamera(
      positionGeometry.xy.add(vec2(0, BODY.height / 2)),
      0,
      stand,
    );

    const bird = new Mesh(new PlaneGeometry(BODY.width, BODY.height), bodyPaint);
    const tail = createTail(feather, opened, stand);
    const object = new Group().add(bird, tail);

    // The paint puts the corners somewhere else than the shape says.
    bird.frustumCulled = false;
    tail.frustumCulled = false;

    return {
      object,
      show({ x, z }, seconds) {
        const share = Math.min(seconds / OPENS_SECONDS, 1);
        // A little past the end and back, as a fan that somebody opens at once.
        const past = 1 + 2.2 * (share - 1) ** 3 + 1.2 * (share - 1) ** 2;

        object.position.set(x, floorHeightAt({ x, z }), z);
        stand.place.value.copy(object.position);
        stand.up.value =
          stepOf(seconds, 0, 0.16) * (1 - stepOf(seconds, FOLDS_AT, FOLDS_AT + FOLDS_SECONDS));
        opened.value = past;
        object.visible = stand.up.value > 0;
      },
    };
  };
}
