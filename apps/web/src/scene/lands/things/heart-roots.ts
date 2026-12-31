import { MathUtils } from "three";

import { createToonPaint } from "../../drawing/paint/toon";
import { dye } from "../../drawing/shapes/dye";
import { joinShapes } from "../../drawing/shapes/join";
import type { Point } from "../../drawing/shapes/limb";
import { createRoot } from "../../drawing/shapes/root";
import type { ThingPart } from "./thing";

/** In radians, from the south. He stands in the north, so nothing grows in front of him. */
const HIS_PLACE = 0.62;

interface Ring {
  readonly count: number;
  readonly radius: number;
  /** The ones of the south are low, or the camera would only see them. */
  readonly north: number;
  readonly south: number;
  readonly thick: number;
  readonly isOpen: boolean;
}

const RINGS: readonly Ring[] = [
  { count: 15, radius: 16.4, north: 4.6, south: 0.5, thick: 0.95, isOpen: true },
  { count: 12, radius: 20.5, north: 9, south: 0.8, thick: 1.7, isOpen: false },
];

function randomOf(key: number): number {
  return MathUtils.seededRandom(key + 7100);
}

/** Leaves the ground, goes over its neighbor and dives again. */
function createArch(ring: Ring, index: number, key: number) {
  const turn = ((index + randomOf(key) * 0.4) / ring.count) * Math.PI * 2;
  const isNorth = (1 - Math.cos(turn)) / 2;
  const high = MathUtils.lerp(ring.south, ring.north, isNorth) * (0.8 + randomOf(key + 1) * 0.5);
  const half = (Math.PI / ring.count) * 1.9;
  const at = (away: number, height: number, outside: number): Point => [
    Math.sin(turn + away * half) * (ring.radius + outside),
    height,
    Math.cos(turn + away * half) * (ring.radius + outside),
  ];

  return createRoot({
    way: [
      at(-1, -1.2, 0.6),
      at(-0.55, high * 0.6, 0),
      at(0, high, 0.9 + randomOf(key + 2)),
      at(0.5, high * 0.45, 0.2),
      at(1, -1.2, 0.8),
    ],
    near: ring.thick * MathUtils.lerp(0.7, 1.1, isNorth),
    far: ring.thick * 0.5,
  });
}

function isInFrontOfHim(index: number, count: number): boolean {
  return Math.abs((index / count) * Math.PI * 2 - Math.PI) < HIS_PLACE;
}

/** The roots that close the last floor, from its middle. */
export function createHeartRoots(): ThingPart[] {
  const arches = RINGS.flatMap((ring, order) =>
    Array.from({ length: ring.count }, (_, index) => index)
      .filter((index) => !ring.isOpen || !isInFrontOfHim(index, ring.count))
      .map((index) => createArch(ring, index, order * 100 + index * 5)),
  );

  return [
    {
      geometry: dye(joinShapes(arches), ({ x, y, z }) => {
        const isFar = Math.hypot(x, z) > 19;
        const isLight = Math.sin(x * 3.1 + y * 5.3 + z * 2.7) > 0.45;

        if (isFar) {
          return isLight ? "#3f2a23" : "#33211c";
        }

        return isLight ? "#7a543b" : "#5f3f2d";
      }),
      material: createToonPaint({ vertexColors: true }),
    },
  ];
}
