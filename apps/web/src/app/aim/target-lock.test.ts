import { describe, expect, test } from "bun:test";

import { floorHeightAt, type GroundPoint, PLACES } from "@nelcota/game";
import { Vector3 } from "three";

import type { Body } from "../../scene/view/aim";
import { GameCamera } from "../../scene/view/camera";
import { createStillMatch } from "../match/still-match";
import { createTargetLock, findLockable } from "./target-lock";

const PICTURE = { left: 40, top: 60, width: 1600, height: 900 };
const HERO = PLACES.ranch;
const PLAYER = { ...createStillMatch().player, x: HERO.x, z: HERO.z };
const FOE: Body = { id: "foe", radius: 0.5, x: HERO.x + 5, z: HERO.z };
const OTHER: Body = { id: "other", radius: 0.5, x: HERO.x - 3, z: HERO.z };

function farFrom(meters: number): Body {
  return { ...FOE, x: HERO.x + meters };
}

/** Who is chosen with the mouse on this place of the ground. */
function chooseAt(
  place: GroundPoint | null,
  foes: readonly Body[],
  isLocked = false,
): string | undefined {
  const camera = new GameCamera();

  camera.lens.aspect = PICTURE.width / PICTURE.height;
  camera.lens.updateProjectionMatrix();
  camera.jumpTo(HERO);
  camera.update(1 / 60);
  camera.lens.updateMatrixWorld();

  const search = { picture: PICTURE, camera, feet: floorHeightAt(HERO), isLocked };

  if (place === null) {
    return findLockable({ ...search, spot: null }, HERO, foes)?.id;
  }

  const point = new Vector3(place.x, floorHeightAt(place), place.z).project(camera.lens);
  const spot = {
    x: PICTURE.left + ((point.x + 1) / 2) * PICTURE.width,
    y: PICTURE.top + ((1 - point.y) / 2) * PICTURE.height,
  };

  return findLockable({ ...search, spot }, HERO, foes)?.id;
}

describe("who is chosen", () => {
  test("is who is under the mouse, even with somebody closer to who plays", () => {
    expect(chooseAt(FOE, [OTHER, FOE])).toBe("foe");
  });

  test("is who is closest to the mouse, however far it is from them", () => {
    expect(chooseAt({ x: FOE.x + 2, z: FOE.z }, [OTHER, FOE])).toBe("foe");
    expect(chooseAt({ x: FOE.x, z: FOE.z + 4 }, [OTHER, FOE])).toBe("foe");
    expect(chooseAt({ x: OTHER.x - 3, z: OTHER.z + 3 }, [OTHER, FOE])).toBe("other");
    expect(chooseAt(FOE, [])).toBeUndefined();
  });

  test("with somebody already chosen, is nobody when the mouse is far from everybody", () => {
    expect(chooseAt({ x: FOE.x + 2, z: FOE.z }, [OTHER, FOE], true)).toBe("foe");
    expect(chooseAt({ x: FOE.x, z: FOE.z + 4 }, [OTHER, FOE], true)).toBeUndefined();
  });

  test("with a mouse, is never somebody out of the picture", () => {
    const hidden: Body = { ...FOE, id: "hidden", x: HERO.x, z: HERO.z + 17 };

    expect(chooseAt(HERO, [hidden])).toBeUndefined();
    expect(chooseAt(HERO, [hidden, FOE])).toBe("foe");
  });

  test("is who is closest when there is no mouse", () => {
    expect(chooseAt(null, [FOE, OTHER])).toBe("other");
    expect(chooseAt(null, [])).toBeUndefined();
  });

  test("is never somebody too far to fight", () => {
    expect(chooseAt(null, [farFrom(18)])).toBe("foe");
    expect(chooseAt(null, [farFrom(18.1)])).toBeUndefined();
  });
});

describe("the lock", () => {
  test("stays on the same foe wherever they go, and gives where they are now", () => {
    const lock = createTargetLock();

    lock.toggle(FOE);

    expect(lock.follow(PLAYER, [OTHER, farFrom(20)])).toEqual(farFrom(20));
  });

  test("changes to another foe, and ends with the same one or with nobody", () => {
    const lock = createTargetLock();
    const press = (body: Body | null): string | undefined => {
      lock.toggle(body);

      return lock.follow(PLAYER, [FOE, OTHER])?.id;
    };

    expect(press(FOE)).toBe("foe");
    expect(press(OTHER)).toBe("other");
    expect(press(OTHER)).toBeUndefined();
    expect(press(FOE)).toBe("foe");
    expect(press(null)).toBeUndefined();
  });

  test.each([
    ["the foe dies", PLAYER, [OTHER]],
    ["the foe stays far behind", PLAYER, [farFrom(22.1)]],
    ["who plays falls", { ...PLAYER, action: { kind: "fallen", steps: 0 } as const }, [FOE]],
  ])("ends when %s, and does not come back by itself", (_, player, foes) => {
    const lock = createTargetLock();

    lock.toggle(FOE);

    expect(lock.follow(player, foes)).toBeNull();
    expect(lock.follow(PLAYER, [FOE])).toBeNull();
  });

  test("does not go to the next match, where the foes have the same names", () => {
    const lock = createTargetLock();

    lock.toggle(FOE);
    lock.start();

    expect(lock.follow(PLAYER, [FOE])).toBeNull();
  });
});
