import { mix, sin, smoothstep, time, vec3 } from "three/tsl";
import type { Node } from "three/webgpu";

import { paint } from "../drawing/paint/paint";
import type { GroundPaint } from "./ground-color";
import { brush, cracks, crumbs, patches, smallPatches, stroke } from "./strokes";
import type { TerrainHere } from "./terrain-mask";

/** The last fight needs a floor where everybody sees the warnings, so there it only glimmers. */
const GLOW_ON_THE_FLOOR = 0.1;

/** Red earth that has not seen rain, open in long cracks. */
function paintEarth(): Node<"vec3"> {
  const middle = mix(paint("#a9603f"), paint("#b9734a"), stroke(patches, 0.06, 0.03));
  const painted = mix(paint("#925036"), middle, stroke(patches, -0.24, 0.03));
  const lit = mix(painted, paint("#cf8d5a"), stroke(smallPatches, 0.4, 0.03).mul(0.45));
  const grain = mix(lit, lit.mul(0.9), stroke(crumbs, 0.42, 0.03));

  return mix(paint("#70382a"), grain, stroke(cracks, 0.017, 0.012));
}

function paintRock(): Node<"vec3"> {
  const slab = mix(paint("#a88c78"), paint("#bda189"), stroke(patches, 0, 0.04));
  const worn = mix(slab, paint("#cdb49c"), stroke(brush, 0.3, 0.05).mul(0.6));

  return mix(paint("#7d6355"), worn, stroke(cracks, 0.022, 0.012));
}

function paintAshes(): Node<"vec3"> {
  const burnt = mix(paint("#33262a"), paint("#453237"), stroke(patches, 0.04, 0.05));
  const dusty = mix(burnt, paint("#6a565a"), stroke(smallPatches, 0.38, 0.04).mul(0.5));

  return mix(dusty, dusty.mul(0.85), stroke(crumbs, 0.4, 0.03));
}

interface Soils {
  readonly rock: Node<"float">;
  readonly ashes: Node<"float">;
}

function paintTrail(edge: Node<"float">, { rock, ashes }: Soils): Node<"vec3"> {
  const bySoil = (earth: string, stone: string, ash: string): Node<"vec3"> =>
    mix(mix(paint(earth), paint(stone), rock), paint(ash), ashes);
  const trodden = stroke(edge.negate().add(smallPatches.mul(0.55)), 0.62, 0.03);
  const middle = mix(
    bySoil("#c27a4b", "#b99d86", "#5a4144"),
    bySoil("#d6925f", "#ceb49c", "#6b4f50"),
    trodden,
  );
  const worn = mix(middle, middle.mul(1.08), stroke(brush, 0.32, 0.05).mul(0.7));
  const grain = mix(worn, worn.mul(0.9), stroke(crumbs, 0.42, 0.03));

  return mix(grain, bySoil("#6b3421", "#7b6151", "#2a1c20"), stroke(edge, -0.12, 0.03));
}

/** The fire under the burnt ground breathes slowly, and is seen only through its cracks. */
function paintGlow(ashes: Node<"float">, isInside: Node<"float">): Node<"vec3"> {
  const breath = sin(time.mul(0.9).add(patches.mul(9)))
    .mul(0.25)
    .add(0.75);
  const vein = smoothstep(0.075, 0.012, cracks);
  const hot = smoothstep(0.045, 0.006, cracks);
  const fire = mix(paint("#e02a08"), paint("#ffb236"), hot);

  return fire
    .mul(vein)
    .mul(breath)
    .mul(ashes)
    .mul(mix(1, GLOW_ON_THE_FLOOR, isInside));
}

/** Red earth, bare rock and the ground that never stopped burning. */
export function paintBacklands({ path, water, soil }: TerrainHere): GroundPaint {
  const crumbled = crumbs.mul(0.07);
  const trailEdge = path.add(crumbled);
  const waterEdge = water.add(crumbled);
  const soils: Soils = {
    rock: stroke(soil.negate().add(smallPatches.mul(0.35)), 0.5, 0.06),
    ashes: smoothstep(0.3, 0.8, soil.add(smallPatches.mul(0.35))),
  };
  // The rock ends in a dark line, as the trails do.
  const rockEdge = soils.rock.mul(soils.rock.oneMinus()).mul(4);
  const bare = mix(mix(paintEarth(), paintRock(), soils.rock), paint("#6b3a2b"), rockEdge);
  const field = mix(bare, paintAshes(), soils.ashes);
  const inked = mix(
    field,
    field.mul(vec3(0.74, 0.7, 0.7)),
    stroke(trailEdge.negate(), -0.16, 0.03),
  );
  const isInside = stroke(trailEdge.negate(), 0, 0.03);
  const withTrails = mix(inked, paintTrail(trailEdge, soils), isInside);
  const mud = mix(paint("#8d5638"), paint("#6b3f2c"), stroke(waterEdge, 0.24, 0.04));

  return {
    meadow: paint("#b98a45"),
    ground: mix(withTrails, mud, stroke(waterEdge.negate(), -0.5, 0.04)),
    glow: paintGlow(soils.ashes, isInside),
  };
}
