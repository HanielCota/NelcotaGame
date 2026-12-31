import type { Throwable } from "@nelcota/game";
import { BoxGeometry, type BufferGeometry, CylinderGeometry, Group, Matrix4 } from "three";
import type { MeshBasicNodeMaterial, MeshToonNodeMaterial } from "three/webgpu";

import { createInstances } from "../../drawing/instances";
import { createOutlines } from "../../drawing/paint/outline";
import { createToonPaint } from "../../drawing/paint/toon";
import { dye } from "../../drawing/shapes/dye";
import { joinShapes } from "../../drawing/shapes/join";
import { createRockPaint, createRockShape } from "../rocks";

const WOOD = { plank: "#b77b45", border: "#8a5630" } as const;
const BARREL = { side: "#d8432f", lid: "#a92c22", band: "#4c3a3a", sign: "#ffd23d" } as const;
const STONE_SIZE = 0.62;
const HERE = [new Matrix4()];

function createCrate(): BufferGeometry {
  const side = 0.86;
  const beam = 0.12;
  const edge = side / 2;
  const corners = [-edge, edge];
  const beams = corners.flatMap((first) =>
    corners.flatMap((second) => [
      new BoxGeometry(side + beam, beam, beam).translate(0, first, second),
      new BoxGeometry(beam, side + beam, beam).translate(first, 0, second),
      new BoxGeometry(beam, beam, side + beam).translate(first, second, 0),
    ]),
  );

  return joinShapes([
    dye(new BoxGeometry(side, side, side), WOOD.plank),
    ...beams.map((one) => dye(one, WOOD.border)),
  ]);
}

/** Red, because it explodes. */
function createBarrel(): BufferGeometry {
  const band = (height: number): BufferGeometry =>
    dye(new CylinderGeometry(0.43, 0.43, 0.07, 16).translate(0, height, 0), BARREL.band);

  return joinShapes([
    dye(new CylinderGeometry(0.4, 0.42, 0.52, 16).translate(0, 0.26, 0), BARREL.side),
    dye(new CylinderGeometry(0.42, 0.4, 0.52, 16).translate(0, -0.26, 0), BARREL.side),
    dye(new CylinderGeometry(0.34, 0.34, 0.03, 16).translate(0, 0.53, 0), BARREL.lid),
    band(0.4),
    band(-0.4),
    dye(new CylinderGeometry(0.435, 0.435, 0.12, 16), BARREL.sign),
  ]);
}

/** Prepares the things that he may lift, each one with its middle at the origin. */
export function createHeldThingsMaker(): () => Record<Throwable, Group> {
  const painted = createToonPaint({ vertexColors: true });
  const shapes: Record<
    Throwable,
    { geometry: BufferGeometry; material: MeshBasicNodeMaterial | MeshToonNodeMaterial }
  > = {
    stone: {
      geometry: createRockShape().scale(STONE_SIZE, STONE_SIZE, STONE_SIZE),
      material: createRockPaint(),
    },
    crate: { geometry: createCrate(), material: painted },
    barrel: { geometry: createBarrel(), material: painted },
  };

  function createThing(thing: Throwable): Group {
    const { geometry, material } = shapes[thing];

    return new Group().add(
      createOutlines(geometry, HERE),
      createInstances({ geometry, material }, HERE),
    );
  }

  return () => ({
    stone: createThing("stone"),
    crate: createThing("crate"),
    barrel: createThing("barrel"),
  });
}
