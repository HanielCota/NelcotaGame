import { TOTAL_ECLIPSE } from "@nelcota/game";
import { float, smoothstep } from "three/tsl";
import type { Node, UniformNode } from "three/webgpu";

import { RINGS } from "./silver-rings";

/** How wide the light is from its middle, in meters: first a thread, and wider after each ring. */
const THREAD = 0.1;
const WIDTHS = [0.42, 0.82, TOTAL_ECLIPSE.halfWidth] as const;
const OPENS_METERS = 0.22;

/** After the rings it comes down, or it would look far from the ground that it burns. */
const COMES_DOWN = { from: 2.3, to: 6.5, meters: 0.65 } as const;

export interface BeamLook {
  /** Meters that the light has now. */
  length: UniformNode<"float", number>;
  pulse: UniformNode<"float", number>;
  age: UniformNode<"float", number>;
}

/** How wide the light is there, from its middle, in meters. */
export function widthAt(ahead: Node<"float">): Node<"float"> {
  let width: Node<"float"> = float(THREAD);
  let last = THREAD;

  for (const [index, { ahead: place }] of RINGS.entries()) {
    const next = WIDTHS[index] ?? last;

    width = width.add(smoothstep(place, place + OPENS_METERS, ahead).mul(next - last));
    last = next;
  }

  return width;
}

/** How far it is under the hand there. */
export function heightAt(ahead: Node<"float">): Node<"float"> {
  return smoothstep(COMES_DOWN.from, COMES_DOWN.to, ahead).mul(-COMES_DOWN.meters);
}
