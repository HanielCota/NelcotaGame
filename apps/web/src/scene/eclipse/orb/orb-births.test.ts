import { expect, test } from "bun:test";

import { Group, Object3D, Vector3 } from "three";

import { leadLeft, OrbBirths } from "./orb-births";

/** A hand that is away from the middle of the body, turned with it, and holds the sphere. */
function holdOrb(heading: number): Object3D {
  const body = new Group();
  const orb = new Object3D();

  body.position.set(10, 0, 20);
  body.rotation.y = heading;
  orb.position.set(-0.4, 1.8, 1);
  body.add(orb);

  return orb;
}

test.each([0, 1.2, Math.PI])("a shot starts at the sphere when she looks to %d", (heading) => {
  const orb = holdOrb(heading);
  const births = new OrbBirths(() => orb);
  const place = new Vector3(10, 1.45, 20.5);
  const { lead, bornAt } = births.of({ id: "dart", owner: "ana", seconds: 0.03 }, place);
  const start = place.clone().addScaledVector(lead, leadLeft(0));

  expect(bornAt).toBe(0.03);
  expect(start.distanceTo(orb.getWorldPosition(new Vector3()))).toBeCloseTo(0);
});

test("it keeps where it was born, also when the scepter goes away", () => {
  const orb = holdOrb(0);
  const births = new OrbBirths(() => orb);
  const shot = { id: "dart", owner: "ana", seconds: 0 };
  const first = births.of(shot, new Vector3());

  orb.position.set(5, 5, 5);
  births.keep([shot]);

  expect(births.of(shot, new Vector3())).toBe(first);

  births.keep([]);

  expect(births.of(shot, new Vector3())).not.toBe(first);
});

test("it joins the way of the match, and never goes past it", () => {
  expect(leadLeft(-1)).toBe(1);
  expect(leadLeft(0.1)).toBeLessThan(0.5);
  expect(leadLeft(0.2)).toBe(0);
  expect(leadLeft(3)).toBe(0);
});

test("without a scepter to look at, it stays where the match has it", () => {
  const births = new OrbBirths(() => null);

  expect(births.of({ id: "dart", owner: "gone", seconds: 0 }, new Vector3(1, 2, 3)).lead).toEqual(
    new Vector3(),
  );
});
