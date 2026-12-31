import { expect, test } from "bun:test";

import { Group, Object3D, Quaternion, Vector3 } from "three";

import { Pendulum } from "./pendulum";

const CALM = new Vector3();
const STEP = 1 / 60;

function hang(): { holder: Group; node: Object3D; charm: Pendulum } {
  const holder = new Group();
  const node = new Object3D();

  node.position.set(0, 2, 0);
  holder.add(node);

  return { holder, node, charm: new Pendulum(node, 0.3) };
}

/** Where the lower end is, seen from the hook. */
function endOf(node: Object3D): Vector3 {
  return new Vector3(0, -1, 0).applyQuaternion(node.getWorldQuaternion(new Quaternion()));
}

function swing(charm: Pendulum, wind: Vector3, seconds: number): void {
  for (let step = 0; step < seconds / STEP; step += 1) {
    charm.swing(wind, STEP);
  }
}

test("the charm still hangs straight down when what holds it leans", () => {
  const { holder, node, charm } = hang();

  swing(charm, CALM, 0.1);
  holder.rotation.set(0.5, 1.2, 0.4);
  swing(charm, CALM, 6);

  expect(endOf(node).y).toBeCloseTo(-1, 2);
});

test("it stays behind when who holds it leaves, and then comes back", () => {
  const { holder, node, charm } = hang();

  swing(charm, CALM, 0.1);
  holder.position.x += 0.1;
  swing(charm, CALM, STEP);

  expect(endOf(node).x).toBeLessThan(-0.1);

  swing(charm, CALM, 6);

  expect(endOf(node).x).toBeCloseTo(0, 2);
});

test("the wind of the beam pushes it back", () => {
  const { node, charm } = hang();

  swing(charm, new Vector3(0, 0, -20), 6);

  expect(endOf(node).z).toBeLessThan(-0.4);
});
