import type { Placement } from "@nelcota/game";
import { BufferGeometry, Group, Matrix4, Mesh, type Texture } from "three";
import {
  cos,
  materialColor,
  normalLocal,
  positionGeometry,
  positionLocal,
  sin,
  time,
  transformNormalToView,
  vec3,
} from "three/tsl";
import type { Node } from "three/webgpu";

import { DRAW_ORDER } from "../drawing/draw-order";
import { createInstances, placeMatrix } from "../drawing/instances";
import { loadModel } from "../drawing/model";
import { createOutlinePaint, createOutlines } from "../drawing/paint/outline";
import { createToonPaint } from "../drawing/paint/toon";

/** The wheel, measured in the model: it stands outside the wall, and turns around the X axis. */
const AXLE = { y: 1.9, z: -0.17 };
const WALL_X = 1.84;
/** The eaves are right over the wheel, so what belongs to it ends closer to the axle up there. */
const REACH_METERS = { up: 1.79, down: 1.95 };

/** In the model it ends over the ground. This much lower, its paddles go into the water. */
const SUNK_METERS = 0.3;

const LINE_METERS = 0.022;

/**
 * The painting of the model already has a shadow on the lower half of the wheel. It would go around
 * with it, so the paint is this much lighter there, measured in the texture.
 */
const PAINTED_SHADOW = 0.9;

/** As slow as the brook under it, which runs to the south. */
const RADIANS_PER_SECOND = -0.55;

interface MillParts {
  readonly house: BufferGeometry;
  /** Around its own axle. */
  readonly wheel: BufferGeometry;
}

/** The same corners, but only some of the triangles. */
function onlyTriangles(whole: BufferGeometry, corners: number[]): BufferGeometry {
  return new BufferGeometry().copy(whole).setIndex(corners);
}

/** The house and its wheel are a single shape in the file, and only the wheel moves. */
export function takeWheelApart(mill: BufferGeometry): MillParts {
  const places = mill.getAttribute("position");
  const corners = [...(mill.getIndex()?.array ?? [])];
  const house: number[] = [];
  const wheel: number[] = [];

  function isOfWheel(corner: number): boolean {
    const up = places.getY(corner) - AXLE.y;
    const reach = Math.hypot(up, places.getZ(corner) - AXLE.z);

    return places.getX(corner) > WALL_X && reach < REACH_METERS[up > 0 ? "up" : "down"];
  }

  for (let first = 0; first < corners.length; first += 3) {
    const triangle = corners.slice(first, first + 3);

    (triangle.every(isOfWheel) ? wheel : house).push(...triangle);
  }

  return {
    house: onlyTriangles(mill, house),
    wheel: onlyTriangles(mill, wheel).translate(0, -AXLE.y, -AXLE.z),
  };
}

function turnAroundAxle(place: Node<"vec3">): Node<"vec3"> {
  const angle = time.mul(RADIANS_PER_SECOND);

  return vec3(
    place.x,
    place.y.mul(cos(angle)).sub(place.z.mul(sin(angle))),
    place.y.mul(sin(angle)).add(place.z.mul(cos(angle))),
  );
}

/** 0 at the top of the still wheel, and 1 at its bottom. */
function lowness(): Node<"float"> {
  const { y, z } = positionGeometry;

  return y
    .div(y.mul(y).add(z.mul(z)).sqrt().max(0.001))
    .oneMinus()
    .div(2);
}

/** The wheel in its place, and the line around it, both turning. */
function createWheel(wheel: BufferGeometry, map: Texture | null, place: Matrix4): Group {
  const turning = new Group();

  const outline = new Mesh(
    wheel,
    createOutlinePaint({ meters: LINE_METERS, move: turnAroundAxle }),
  );
  const wood = new Mesh(
    wheel,
    createToonPaint({
      map,
      colorNode: materialColor.mul(lowness().mul(PAINTED_SHADOW).add(1)),
      positionNode: turnAroundAxle(positionLocal),
      normalNode: transformNormalToView(turnAroundAxle(normalLocal)),
    }),
  );

  outline.renderOrder = DRAW_ORDER.outline;
  wood.castShadow = true;
  wood.receiveShadow = true;
  turning.add(outline, wood);
  turning.applyMatrix4(place);

  return turning;
}

/** The watermill, with the wheel that the brook turns. */
export async function createMill(url: string, places: Placement[]): Promise<Group> {
  const { geometry, map } = await loadModel(url);
  const { house, wheel } = takeWheelApart(geometry);
  const houses = places.map(placeMatrix);
  const axle = new Matrix4().makeTranslation(0, AXLE.y - SUNK_METERS, AXLE.z);
  const mill = new Group();

  mill.add(
    createOutlines(house, houses),
    createInstances({ geometry: house, material: createToonPaint({ map }) }, houses),
    // Not copies of one: their paint only knows the corners after they are in place, off the axle.
    ...houses.map((place) => createWheel(wheel, map, place.clone().multiply(axle))),
  );

  return mill;
}
