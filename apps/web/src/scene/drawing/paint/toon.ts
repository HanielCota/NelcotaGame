import { DataTexture, DoubleSide, LinearFilter, RedFormat } from "three";
import { transformNormalToView, vec3 } from "three/tsl";
import {
  MeshLambertNodeMaterial,
  type MeshLambertNodeMaterialParameters,
  MeshToonNodeMaterial,
  type MeshToonNodeMaterialParameters,
} from "three/webgpu";

// Shadow, middle and light. Between them there is almost no gradient, as in a drawing.
const LIGHT_STEPS = [120, 205, 255];

/**
 * Each step is repeated, and the card mixes only the two neighbours where one step ends. This makes
 * a border about one pixel wide. Without it the border has teeth, because the smoothing of the
 * edges only sees where a shape ends, not where a color changes inside it.
 */
const REPEATS = 14;

function createLightSteps(): DataTexture {
  const shades = new Uint8Array(
    LIGHT_STEPS.flatMap((shade) => Array.from({ length: REPEATS }, () => shade)),
  );
  const steps = new DataTexture(shades, shades.length, 1, RedFormat);

  steps.minFilter = LinearFilter;
  steps.magFilter = LinearFilter;
  steps.needsUpdate = true;

  return steps;
}

const lightSteps = createLightSteps();

/** Paint that takes the light in steps, as in a drawing. */
export function createToonPaint(paint: MeshToonNodeMaterialParameters): MeshToonNodeMaterial {
  return new MeshToonNodeMaterial({ ...paint, gradientMap: lightSteps });
}

/** Paint for thin things, such as grass: every side takes the light as if it looked at the sky. */
export function createFlatPaint(paint: MeshLambertNodeMaterialParameters): MeshLambertNodeMaterial {
  return new MeshLambertNodeMaterial({
    ...paint,
    side: DoubleSide,
    normalNode: transformNormalToView(vec3(0, 1, 0)),
  });
}
