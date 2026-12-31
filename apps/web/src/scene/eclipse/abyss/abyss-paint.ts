import { float, mix, positionGeometry, smoothstep, vec2 } from "three/tsl";
import type { MeshBasicNodeMaterial, Node } from "three/webgpu";

import { brushNoise, createGlowPaint, past, ring } from "../../drawing/paint/brush";
import { paint } from "../../drawing/paint/paint";
import { type Coat, ECLIPSE, paintOver } from "../eclipse-paint";

/** The black core, in shares of the drawing. */
const CORE = 0.3;

/** The flames go up in the drawing, so the core stays under its middle. */
const CORE_DOWN = 0.34;

interface FireLook {
  /** In seconds. */
  age: Node<"float">;
  /** So two fires are never the same. */
  seed: Node<"float">;
}

/** The colors of a fire, from its border to its heart. */
export interface FireTones {
  outside: string;
  tips: string;
  warm: string;
  hot: string;
}

/** Violet that ends in ember. */
export const ABYSS_TONES: FireTones = {
  outside: ECLIPSE.violet,
  tips: ECLIPSE.ember,
  warm: ECLIPSE.pale,
  hot: ECLIPSE.light,
};

/** Flames from the bottom of the drawing to its top. */
function paintFlames(spot: Node<"vec2">, { age, seed }: FireLook, tones: FireTones): Coat {
  const up = spot.y.max(0);
  const torn = brushNoise(vec2(spot.x.mul(2.6).add(seed), spot.y.mul(1.7).sub(age.mul(4.2))));
  const body = vec2(
    spot.x.mul(up.mul(0.75).add(1)),
    spot.y.mul(mix(1, 0.44, smoothstep(0, 0.2, spot.y))),
  );
  const heat = float(0.56)
    .sub(body.length())
    .add(torn.sub(0.5).mul(up.mul(0.7).add(0.22)));
  const tips = smoothstep(0.35, 0.95, spot.y.add(torn.mul(0.5)).sub(0.2));
  const outside = mix(paint(tones.outside), paint(tones.tips), tips.mul(past(torn, 0.42)));
  const warm = mix(outside, paint(tones.warm), past(heat, 0.2));

  return {
    color: mix(warm, paint(tones.hot), past(heat, 0.33)),
    opacity: past(heat, 0).mul(mix(0.95, 0.75, up)),
  };
}

/** Little embers that leave the flames and go up. */
function paintEmbers(
  under: Coat,
  spot: Node<"vec2">,
  { age, seed }: FireLook,
  { tips }: FireTones,
): Coat {
  const grains = brushNoise(vec2(spot.x.mul(7).add(seed), spot.y.mul(5).sub(age.mul(7))));
  const embers = past(grains, 0.84)
    .mul(smoothstep(0.95, 0.4, spot.x.abs().add(spot.y.abs().mul(0.5))))
    .mul(smoothstep(-0.1, 0.2, spot.y));

  return paintOver(under, paint(tips), embers);
}

/** A black sphere with cracks that shine, inside a crown of violet fire. */
export function createCorePaint(look: FireLook): MeshBasicNodeMaterial {
  const spot = positionGeometry.xy;
  const place = spot.add(vec2(0, CORE_DOWN));
  const far = place.length();
  const vein = brushNoise(place.mul(4.2).add(look.seed)).sub(0.5).abs();
  const cracks = past(float(0.045).sub(vein), 0).mul(smoothstep(CORE, CORE * 0.75, far));
  const flames = paintEmbers(paintFlames(place, look, ABYSS_TONES), spot, look, ABYSS_TONES);
  const black = paintOver(flames, paint(ECLIPSE.black), past(float(CORE).sub(far), 0));
  const lit = paintOver(black, paint(ECLIPSE.pale), cracks);
  const { color, opacity } = paintOver(
    lit,
    paint(ECLIPSE.light),
    ring(far, float(CORE), float(0.025)),
  );

  return createGlowPaint({ colorNode: color, opacityNode: opacity });
}

/** Only the flames, for who burns. They grow from the place where they are put. */
export function createBurnPaint(look: FireLook, tones: FireTones): MeshBasicNodeMaterial {
  const spot = positionGeometry.xy;
  const { color, opacity } = paintEmbers(
    paintFlames(spot.add(vec2(0, CORE_DOWN)), look, tones),
    spot,
    look,
    tones,
  );

  return createGlowPaint({ colorNode: color, opacityNode: opacity });
}
