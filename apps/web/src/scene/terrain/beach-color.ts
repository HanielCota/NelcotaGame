import { mix, positionWorld, sin, smoothstep, vec3 } from "three/tsl";
import type { Node } from "three/webgpu";

import { paint } from "../drawing/paint/paint";
import { type GroundPaint, paintGrass, paintMud } from "./ground-color";
import { brush, crumbs, patches, smallPatches, stroke } from "./strokes";
import type { TerrainHere } from "./terrain-mask";

/** Meters from the sea where the sand is still wet. */
const WET_METERS = 1.5;

/** The wind leaves thin waves on the dry sand, across the way in which it blows. */
function paintSand(water: Node<"float">): Node<"vec3"> {
  const place = positionWorld.xz;
  const dunes = sin(place.y.mul(3.1).add(place.x.mul(0.9)).add(patches.mul(7)));
  const middle = mix(paint("#eccf92"), paint("#f3dba6"), stroke(patches, -0.08, 0.04));
  const lit = mix(middle, paint("#f9e8bf"), stroke(smallPatches, 0.34, 0.03).mul(0.6));
  const waved = mix(lit, paint("#dfbd7f"), stroke(dunes.add(crumbs.mul(0.3)), 0.8, 0.07).mul(0.5));
  const grain = mix(waved, waved.mul(0.93), stroke(crumbs, 0.42, 0.03));
  const wet = smoothstep(WET_METERS, WET_METERS - 0.25, water.add(smallPatches.mul(0.9)));

  return mix(grain, paint("#c79f66"), wet.mul(0.75));
}

/** Feet press the sand of a trail, so it is darker and flatter than the one around it. */
function paintTrail(edge: Node<"float">): Node<"vec3"> {
  const trodden = stroke(edge.negate().add(smallPatches.mul(0.55)), 0.6, 0.04);
  const pressed = mix(paint("#d2a868"), paint("#dcb77b"), trodden);
  const worn = mix(pressed, pressed.mul(1.07), stroke(brush, 0.32, 0.05).mul(0.7));
  const grain = mix(worn, worn.mul(0.91), stroke(crumbs, 0.4, 0.03));

  return mix(grain, paint("#b4854c"), stroke(edge, -0.12, 0.03));
}

/** Dry leaves of the palms, under the oldest of them. */
function paintPalmLeaves(): Node<"vec3"> {
  const floor = mix(paint("#cfae62"), paint("#dcc07a"), stroke(brush, 0.1, 0.05));

  return mix(floor, paint("#a98443"), stroke(brush.negate(), 0.34, 0.05).mul(0.6));
}

/** Sand almost everywhere, with the green that holds it and the mud of the mangrove. */
export function paintBeach({ path, water, gold, soil }: TerrainHere): GroundPaint {
  const crumbled = crumbs.mul(0.07);
  const trailEdge = path.add(crumbled);
  const waterEdge = water.add(crumbled);
  const mud = smoothstep(0.3, 0.85, soil.mul(1.2).add(smallPatches.mul(0.3)));
  const green = stroke(soil.negate().add(smallPatches.mul(0.4)).add(crumbs.mul(0.1)), 0.55, 0.04);
  const grass = paintGrass({ mud });
  const sand = mix(paintSand(waterEdge), grass, green);
  const field = mix(sand, paintMud(waterEdge), mud);
  const meadow = mix(field, paintPalmLeaves(), stroke(gold.add(crumbled), 0.5, 0.05));
  const inked = mix(
    meadow,
    meadow.mul(vec3(0.82, 0.8, 0.78)),
    stroke(trailEdge.negate(), -0.14, 0.03),
  );
  const trail = mix(paintTrail(trailEdge), paintMud(waterEdge), mud);
  const ground = mix(inked, trail, stroke(trailEdge.negate(), 0, 0.03));
  const bank = mix(paint("#d9b579"), paint("#4f3d29"), mud);

  return {
    meadow: grass,
    ground: mix(ground, bank, stroke(waterEdge.negate(), -0.3, 0.05)),
  };
}
