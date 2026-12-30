import { mix, mx_noise_float, positionWorld, smoothstep, vec2, vec3 } from "three/tsl";
import type { Node } from "three/webgpu";

import { paint } from "../drawing/paint/paint";
import { seasonMeadow } from "../drawing/season";
import type { TerrainHere } from "./terrain-mask";

const place = positionWorld.xz;

// Slow waves for the big patches of paint, fast ones to break the edges.
const patches = mx_noise_float(place.mul(0.17));
const smallPatches = mx_noise_float(place.mul(0.55).add(31));
// Long and thin, like the marks of a brush that goes from side to side.
const brush = mx_noise_float(place.mul(vec2(0.9, 2.6)).add(57));
const crumbs = mx_noise_float(place.mul(4.2).add(12));

export interface GroundPaint {
  /** Grass or golden leaves: what the tufts of grass also take as their color. */
  meadow: Node<"vec3">;
  /** The whole ground: meadow, trails and the earth on the banks. */
  ground: Node<"vec3">;
}

interface Soil {
  /** 1 on the pale dust of the quarry. */
  dust: Node<"float">;
  /** 1 on the black mud of the marsh. */
  mud: Node<"float">;
}

/** A border as sharp as a brush stroke, without becoming a staircase. */
function stroke(value: Node<"float">, edge: number, softness = 0.05): Node<"float"> {
  return smoothstep(edge - softness, edge + softness, value);
}

/** The same thing in the three soils of the map. */
function paintSoil(
  { dust, mud }: Soil,
  colors: { earth: string; dust: string; mud: string },
): Node<"vec3"> {
  return mix(mix(paint(colors.earth), paint(colors.dust), dust), paint(colors.mud), mud);
}

function paintGrass({ mud }: Soil): Node<"vec3"> {
  const middle = mix(paint("#8db83c"), paint("#a2c646"), stroke(patches, 0.12, 0.03));
  const painted = mix(paint("#78a637"), middle, stroke(patches, -0.22, 0.03));
  const lit = mix(painted, paint("#b3d052"), stroke(smallPatches, 0.42, 0.02).mul(0.35));

  return seasonMeadow(mix(lit, lit.mul(vec3(0.74, 0.86, 0.8)), mud));
}

function paintLeaves(): Node<"vec3"> {
  const floor = mix(paint("#d9a047"), paint("#dfab55"), stroke(patches, 0.05, 0.05));
  const strokes = mix(floor, paint("#e8bd6c"), stroke(brush, 0.34, 0.05).mul(0.45));

  return mix(strokes, paint("#c98f3a"), stroke(brush.negate(), 0.4, 0.05).mul(0.4));
}

/** Feet pack the middle of a trail, so it is paler than its borders. */
function paintTrail(edge: Node<"float">, soil: Soil): Node<"vec3"> {
  const border = paintSoil(soil, { earth: "#b27c4c", dust: "#c3ab8b", mud: "#6a4f37" });
  const middle = paintSoil(soil, { earth: "#c8935f", dust: "#d8c4a4", mud: "#7d6047" });
  const trodden = stroke(edge.negate().add(smallPatches.mul(0.55)), 0.62, 0.03);
  const earth = mix(border, middle, trodden);
  const worn = mix(earth, earth.mul(1.1), stroke(brush, 0.32, 0.05).mul(0.7));
  const grain = mix(worn, worn.mul(0.9), stroke(crumbs, 0.42, 0.03));
  const lip = paintSoil(soil, { earth: "#80532f", dust: "#97806a", mud: "#46341f" });

  return mix(grain, lip, stroke(edge, -0.12, 0.03));
}

/** Mud is darker the closer it is to the water, with moss on it and rain in the marks of the feet. */
function paintMud(water: Node<"float">): Node<"vec3"> {
  const fromWater = water.add(smallPatches.mul(0.7));
  const damp = mix(paint("#4d3a29"), paint("#66503a"), stroke(fromWater, 0.85, 0.06));
  const dry = mix(damp, paint("#7b6249"), stroke(fromWater.add(patches.mul(1.6)), 2.5, 0.06));
  const dragged = mix(dry, dry.mul(0.86), stroke(brush, 0.26, 0.05));
  const moss = stroke(smallPatches.add(crumbs.mul(0.05)), 0.42, 0.03);
  const mossy = mix(dragged, mix(paint("#64752f"), paint("#6f8335"), stroke(crumbs, 0.1)), moss);
  const rain = stroke(brush.negate().add(crumbs.mul(0.12)), 0.44, 0.03);

  return mix(mossy, paint("#6d8f86"), rain.mul(stroke(fromWater, 0.9)).mul(0.55));
}

function paintBank({ mud }: Soil, water: Node<"float">): Node<"vec3"> {
  const sand = mix(paint("#dcbb83"), paint("#b08350"), stroke(water, 0.24, 0.04));
  const wet = mix(paint("#5d4730"), paint("#463522"), stroke(water, 0.24, 0.04));

  return mix(sand, wet, mud);
}

export function paintGround({ path, water, gold, soil }: TerrainHere): GroundPaint {
  const crumbled = crumbs.mul(0.07);
  const trailEdge = path.add(crumbled);
  const waterEdge = water.add(crumbled);
  const soils: Soil = {
    dust: smoothstep(0.35, 0.9, soil.mul(-1.2).add(smallPatches.mul(0.25))),
    // Mud goes far on the feet, so it ends little by little, in spots.
    mud: smoothstep(0.3, 0.85, soil.mul(1.2).add(smallPatches.mul(0.3))),
  };

  const meadow = mix(paintGrass(soils), paintLeaves(), stroke(gold.add(crumbled), 0.5, 0.05));

  // A darker line of grass, as if ink had touched the paper where the earth begins.
  const besideEarth = stroke(trailEdge.min(waterEdge.sub(0.42)).negate(), -0.16, 0.03);
  const inked = mix(meadow, meadow.mul(vec3(0.62, 0.72, 0.68)), besideEarth);
  const isInside = stroke(trailEdge.negate(), 0.12, 0.03);
  const bare = mix(paintTrail(trailEdge, soils), paintMud(waterEdge), soils.mud.mul(isInside));
  const withTrails = mix(inked, bare, stroke(trailEdge.negate(), 0, 0.03));

  return {
    meadow,
    ground: mix(withTrails, paintBank(soils, waterEdge), stroke(waterEdge.negate(), -0.42, 0.03)),
  };
}
