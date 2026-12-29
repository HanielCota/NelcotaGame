import { LinearMipmapLinearFilter, RepeatWrapping, TextureLoader } from "three";
import { float, mix, sin, texture, time, vec2 } from "three/tsl";
import type { Node } from "three/webgpu";

import patternUrl from "../../../assets/textures/water.webp";

const STRETCH_SECONDS = 2.6;
const METERS_PER_SECOND = 1.1;
const SHARPNESS = 4; // the camera looks at the water from the side

type Place = Node<"vec2">;

/** Two paintings that repeat without a seam. Both go from 0 to 1. */
export interface WaterPattern {
  /** The net of light that the sun makes at the bottom. */
  light: (place: Place) => Node<"float">;
  /** Round holes of every size in a sheet of foam. */
  foam: (place: Place) => Node<"float">;
}

export async function loadWaterPattern(): Promise<WaterPattern> {
  const painting = await new TextureLoader().loadAsync(patternUrl);

  painting.wrapS = RepeatWrapping;
  painting.wrapT = RepeatWrapping;
  painting.minFilter = LinearMipmapLinearFilter;
  painting.anisotropy = SHARPNESS;

  return {
    light: (place) => texture(painting, place).r,
    foam: (place) => texture(painting, place).g,
  };
}

/** How far the small waves bend what is seen through them, in meters. */
export function bend(place: Place): Place {
  const across = sin(place.y.mul(1.9).add(time.mul(0.9))).add(
    sin(place.x.mul(1.3).add(place.y.mul(2.7)).sub(time.mul(0.7))).mul(0.6),
  );
  const down = sin(place.x.mul(2.1).sub(time.mul(0.8))).add(
    sin(place.y.mul(1.5).sub(place.x.mul(2.4)).add(time.mul(1.1))).mul(0.6),
  );

  return vec2(across, down).mul(0.07);
}

/**
 * Paints something that the current takes away. A drawing that only moved would stretch forever
 * where the water turns, so two copies take turns: one starts again while only the other is seen.
 * See https://alex.vlachos.com/graphics/Vlachos-SIGGRAPH10-WaterFlow.pdf
 */
export function carry(
  place: Place,
  current: Node<"vec2">,
  draw: (place: Place) => Node<"float">,
): Node<"float"> {
  const turn = time.div(STRETCH_SECONDS).fract();
  const otherTurn = turn.add(0.5).fract();
  const drawAt = (share: Node<"float">): Node<"float"> =>
    draw(place.sub(current.mul(share.sub(0.5).mul(STRETCH_SECONDS * METERS_PER_SECOND))));

  return mix(drawAt(turn), drawAt(otherTurn), float(turn).mul(2).sub(1).abs());
}
