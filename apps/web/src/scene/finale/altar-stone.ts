import { CHESTNUT_PHASES, FINALE_ALTAR, floorHeightAt } from "@nelcota/game";
import {
  CircleGeometry,
  Color,
  CylinderGeometry,
  Group,
  Matrix4,
  Mesh,
  PlaneGeometry,
} from "three";
import { positionGeometry, smoothstep, uniform } from "three/tsl";

import { DRAW_ORDER } from "../drawing/draw-order";
import { createInstances } from "../drawing/instances";
import { createGlowPaint } from "../drawing/paint/brush";
import { createOutlines } from "../drawing/paint/outline";
import { createToonPaint } from "../drawing/paint/toon";
import { dye } from "../drawing/shapes/dye";
import { joinShapes } from "../drawing/shapes/join";
import type { ShownFinale } from "../shown-fight";
import { holeAt, lightOfHole } from "./altar-path";
import { colorOfChestnut } from "./chestnut";

const RADIUS = 1.75;
/** So low that nobody needs to climb it. */
const HEIGHT = 0.07;
const HOLE = 0.31;
const RAY = { width: 0.55, height: 4.2 } as const;
const HERE = [new Matrix4()];

function createStone() {
  const holes = CHESTNUT_PHASES.map((_, index) => {
    const { x, z } = holeAt(index);
    const at = [x - FINALE_ALTAR.x, HEIGHT, z - FINALE_ALTAR.z] as const;

    return [
      dye(new CircleGeometry(HOLE + 0.09, 20).rotateX(-Math.PI / 2), "#e0c08a").translate(
        at[0],
        at[1] + 0.006,
        at[2],
      ),
      dye(new CircleGeometry(HOLE, 20).rotateX(-Math.PI / 2), "#2a1712").translate(
        at[0],
        at[1] + 0.012,
        at[2],
      ),
    ];
  });

  return joinShapes([
    dye(new CylinderGeometry(RADIUS, RADIUS + 0.12, HEIGHT, 40), "#a38d72").translate(
      0,
      HEIGHT / 2,
      0,
    ),
    dye(new CircleGeometry(0.55, 28).rotateX(-Math.PI / 2), "#c9a56a").translate(
      0,
      HEIGHT + 0.006,
      0,
    ),
    dye(new CircleGeometry(0.4, 28).rotateX(-Math.PI / 2), "#6d4a33").translate(
      0,
      HEIGHT + 0.012,
      0,
    ),
    ...holes.flat(),
  ]);
}

/** The camera never turns around, so a flat light that looks at the south is a column. */
function createRay(index: number) {
  const light = uniform(0);
  const { x, y } = positionGeometry;
  const side = smoothstep(RAY.width, 0, x.abs());
  const up = smoothstep(RAY.height, 0, y);
  const ray = new Mesh(
    new PlaneGeometry(RAY.width * 2, RAY.height).translate(0, RAY.height / 2, 0),
    createGlowPaint({
      color: new Color(colorOfChestnut(index)),
      opacityNode: side.pow(1.6).mul(up.pow(1.4)).mul(0.85).mul(light),
    }),
  );
  const spot = holeAt(index);

  ray.position.set(spot.x - FINALE_ALTAR.x, HEIGHT, spot.z - FINALE_ALTAR.z);
  ray.renderOrder = DRAW_ORDER.effect;

  return { ray, light };
}

export interface AltarStone {
  readonly object: Group;
  show: (finale: ShownFinale) => void;
}

/** The altar with five holes. Each chestnut that goes in lights its own color. */
export function createAltarStone(): AltarStone {
  const geometry = createStone();
  const rays = CHESTNUT_PHASES.map((_, index) => createRay(index));
  const object = new Group().add(
    createOutlines(geometry, HERE),
    createInstances(
      { geometry, material: createToonPaint({ vertexColors: true }), castShadow: false },
      HERE,
    ),
    ...rays.map(({ ray }) => ray),
  );

  object.position.set(FINALE_ALTAR.x, floorHeightAt(FINALE_ALTAR), FINALE_ALTAR.z);

  return {
    object,
    show(finale) {
      for (const [index, { ray, light }] of rays.entries()) {
        light.value = lightOfHole(index, finale);
        ray.visible = light.value > 0.01;
      }
    },
  };
}
