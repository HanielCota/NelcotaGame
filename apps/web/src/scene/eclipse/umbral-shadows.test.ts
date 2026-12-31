import { expect, test } from "bun:test";

import {
  Bone,
  BoxGeometry,
  Float32BufferAttribute,
  Group,
  InstancedMesh,
  type Object3D,
  Skeleton,
  SkinnedMesh,
  Uint16BufferAttribute,
} from "three";

import type { Pose } from "../characters/pose";
import { createUmbralShadows } from "./umbral-shadows";

const STEPPING: Pose = {
  hero: "eclipseMage",
  x: 0,
  z: -4,
  heading: 0,
  speed: 0,
  action: { kind: "umbralStep", steps: 1, isBack: false, from: { x: 0, z: 0 } },
  actionSeconds: 1 / 60,
  ailment: null,
  ailmentSeconds: 0,
};

/** A small box tied to one bone, as a body is. */
function createBody(): Group {
  const geometry = new BoxGeometry(0.4, 0.4, 0.4);
  const { count } = geometry.getAttribute("position");

  geometry.setAttribute("skinIndex", new Uint16BufferAttribute(new Uint16Array(count * 4), 4));
  geometry.setAttribute(
    "skinWeight",
    new Float32BufferAttribute(Array.from({ length: count }, () => [1, 0, 0, 0]).flat(), 4),
  );

  const skin = new SkinnedMesh(geometry);
  const bone = new Bone();

  skin.add(bone);
  skin.bind(new Skeleton([bone]));

  return new Group().add(skin);
}

function isPieces(part: Object3D): part is InstancedMesh {
  return part instanceof InstancedMesh;
}

test("the shadow stays where the body is, even after it moved", () => {
  const body = createBody();
  const shadows = createUmbralShadows(body);

  body.position.set(0, 0, -4);
  shadows.show(STEPPING, 1 / 60);

  const [first] = shadows.object.children.filter(isPieces);
  const places = first?.geometry.getAttribute("start");

  expect(first?.visible).toBe(true);
  expect(places?.getZ(0)).toBeCloseTo(-4, 0);
});
