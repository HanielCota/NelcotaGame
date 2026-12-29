import { describe, expect, test } from "bun:test";

import { floorHeightAt, PLACES } from "@nelcota/game";
import { Vector3 } from "three";

import { type Body, findBodyAt, rememberAim } from "./aim";
import { GameCamera } from "./camera";

const { x, z } = PLACES.ranch;
// Away from the corner of the window, as in a page with something above the game.
const PICTURE = { left: 40, top: 60, width: 1600, height: 900 };
const BODY: Body = { id: "one", x, z, radius: 0.42 };

function createLens(): GameCamera["lens"] {
  const camera = new GameCamera();

  camera.lens.aspect = PICTURE.width / PICTURE.height;
  camera.lens.updateProjectionMatrix();
  camera.jumpTo(PLACES.ranch);
  camera.update(1 / 60);
  camera.lens.updateMatrixWorld();

  return camera.lens;
}

/** Points at a place of the world, and maybe some pixels to the right of it. */
function pointAt(place: { x: number; up: number; z: number }, bodies: Body[], pixels = 0) {
  const lens = createLens();
  const floor = floorHeightAt(place);
  const spot = new Vector3(place.x, floor + place.up, place.z).project(lens);
  const mouse = {
    x: PICTURE.left + ((spot.x + 1) / 2) * PICTURE.width + pixels,
    y: PICTURE.top + ((1 - spot.y) / 2) * PICTURE.height,
  };

  return findBodyAt(lens, mouse, bodies, PICTURE)?.id ?? null;
}

describe("who is under the mouse", () => {
  test("is found from the feet to the head", () => {
    expect(pointAt({ x, up: 0.1, z }, [BODY])).toBe("one");
    expect(pointAt({ x, up: 1.6, z }, [BODY])).toBe("one");
  });

  test("is nobody on the ground beside a body, or with nobody there", () => {
    expect(pointAt({ x: x + 1.5, up: 0, z }, [BODY])).toBeNull();
    expect(pointAt({ x, up: 0.5, z }, [])).toBeNull();
  });

  test("still counts about 10 pixels beside the body", () => {
    const side = { x: x + BODY.radius, up: 0.8, z };

    expect(pointAt(side, [BODY], 7)).toBe("one");
    expect(pointAt(side, [BODY], 14)).toBeNull();
  });

  test("is the closest to the mouse when two stand together", () => {
    const other: Body = { ...BODY, id: "other", x: x + 0.9 };

    expect(pointAt({ x: x + 0.3, up: 0.8, z }, [BODY, other])).toBe("one");
    expect(pointAt({ x: x + 0.6, up: 0.8, z }, [BODY, other])).toBe("other");
  });
});

describe("who escapes the mouse", () => {
  test("still counts for a tenth of a second", () => {
    const remember = rememberAim();

    expect(remember(BODY, 0.016)).toBe("one");
    expect(remember(null, 0.06)).toBe("one");
    expect(remember(null, 0.06)).toBeNull();
  });

  test("gives the place at once to another one", () => {
    const remember = rememberAim();

    remember(BODY, 0.016);

    expect(remember({ ...BODY, id: "other" }, 0.016)).toBe("other");
  });

  test("has the whole time again after coming back", () => {
    const remember = rememberAim();

    remember(BODY, 0.016);
    remember(null, 0.08);
    remember(BODY, 0.016);

    expect(remember(null, 0.08)).toBe("one");
  });
});
