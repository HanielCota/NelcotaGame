import type { BufferGeometry } from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";

import { createToonPaint } from "../../drawing/paint/toon";
import { dye } from "../../drawing/shapes/dye";
import { joinShapes } from "../../drawing/shapes/join";
import { createLimb, type Point } from "../../drawing/shapes/limb";
import { createCart } from "../things/cart";
import type { ThingPart } from "../things/thing";
import { STONE_TONES } from "./cut-stone";

const RAIL = "#6c6672";
const WOOD = "#9a5f35";
const DARK_WOOD = "#7c4826";

const HALF_GAUGE = 0.5;
const RAIL_METERS = 7.4;
const SLEEPERS = 9;

/** The rails bend a little, as they go around the floor of the quarry. */
function bendAt(z: number): number {
  return z * z * 0.045;
}

function createRails(): BufferGeometry[] {
  const pieces = SLEEPERS - 1;
  const stops = Array.from(
    { length: SLEEPERS },
    (_, index) => (index / pieces - 0.5) * RAIL_METERS,
  );
  const sleepers = stops.map((z, index) =>
    dye(
      new RoundedBoxGeometry(1.5, 0.12, 0.24, 1, 0.04)
        .rotateY(-z * 0.09)
        .translate(bendAt(z), 0.05, z),
      index % 2 === 0 ? WOOD : DARK_WOOD,
    ),
  );
  const rails = [-HALF_GAUGE, HALF_GAUGE].flatMap((side) =>
    stops.slice(1).map((z, index) => {
      const before = stops[index] ?? z;
      const from: Point = [bendAt(before) + side, 0.15, before];
      const to: Point = [bendAt(z) + side, 0.15, z];

      return dye(createLimb([from, to, 0.05, 0.05]), RAIL);
    }),
  );

  return [...sleepers, ...rails];
}

/** The stones that wait for the next trip. */
function createLoad(): BufferGeometry[] {
  return [
    dye(new RoundedBoxGeometry(0.72, 0.6, 0.7, 1, 0.07), STONE_TONES.top)
      .rotateY(0.2)
      .translate(-0.1, 1.45, -0.48),
    dye(new RoundedBoxGeometry(0.64, 0.5, 0.6, 1, 0.07), STONE_TONES.side)
      .rotateZ(0.3)
      .rotateY(0.9)
      .translate(0.1, 1.42, 0.42),
  ];
}

/** The cart that takes the stones away, standing on its rails. */
export function createMineCart(): ThingPart[] {
  return [
    {
      geometry: joinShapes([...createRails(), ...createCart(), ...createLoad()]),
      material: createToonPaint({ vertexColors: true }),
    },
  ];
}
