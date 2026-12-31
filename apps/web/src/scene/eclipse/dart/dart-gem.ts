import {
  BufferAttribute,
  type BufferGeometry,
  Mesh,
  OctahedronGeometry,
  TorusGeometry,
} from "three";
import { attribute, mix, normalWorld, positionGeometry, smoothstep, step, vec3 } from "three/tsl";
import { MeshBasicNodeMaterial } from "three/webgpu";

import { DRAW_ORDER } from "../../drawing/draw-order";
import { past } from "../../drawing/paint/brush";
import { paint } from "../../drawing/paint/paint";
import { ECLIPSE } from "../eclipse-paint";

/** Half of the width of the dart, and how far its point and its end are, in meters. */
const WIDE = 0.15;
const POINT = 0.62;
const END = 0.46;

const EDGE = 0.13;

/** A long stone with a point at each end. It looks to +Z, as every arrow of this world. */
function createStone(): BufferGeometry {
  const stone = new OctahedronGeometry(1).toNonIndexed();
  const places = stone.getAttribute("position");
  const corners = new Float32Array(places.count * 3);

  for (let corner = 0; corner < places.count; corner += 1) {
    const z = places.getZ(corner);

    places.setZ(corner, z * (z > 0 ? POINT : END));
    places.setX(corner, places.getX(corner) * WIDE);
    places.setY(corner, places.getY(corner) * WIDE);
    corners[corner * 3 + (corner % 3)] = 1;
  }

  stone.setAttribute("corner", new BufferAttribute(corners, 3));
  stone.computeVertexNormals();

  return stone;
}

/** Black faces, bright violet edges and a white point. */
function createStonePaint(): MeshBasicNodeMaterial {
  const corner = attribute<"vec3">("corner", "vec3");
  const edge = past(corner.x.min(corner.y).min(corner.z).negate(), -EDGE);
  const lit = normalWorld.dot(vec3(-0.4, 0.75, 0.5).normalize());
  const face = mix(paint(ECLIPSE.black), paint(ECLIPSE.deep), step(0.45, lit));
  const point = smoothstep(POINT * 0.3, POINT * 0.75, positionGeometry.z);

  return new MeshBasicNodeMaterial({
    transparent: true, // only to be drawn after the night
    colorNode: mix(mix(face, paint(ECLIPSE.pale), edge), paint(ECLIPSE.light), point),
  });
}

export interface DartGem {
  stone: Mesh;
  /** The ring of energy around the strong one. */
  ring: Mesh;
}

/** Prepares the shape and the paint that every dart shares, which are slow to prepare. */
export function createDartGemMaker(): () => DartGem {
  const stone = createStone();
  const paintOfStone = createStonePaint();
  const hoop = new TorusGeometry(0.31, 0.022, 6, 40);
  const paintOfHoop = new MeshBasicNodeMaterial({
    transparent: true,
    colorNode: paint(ECLIPSE.light),
  });

  return () => {
    const gem = { stone: new Mesh(stone, paintOfStone), ring: new Mesh(hoop, paintOfHoop) };

    gem.stone.renderOrder = DRAW_ORDER.front;
    gem.ring.renderOrder = DRAW_ORDER.front;

    return gem;
  };
}
