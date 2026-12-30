import { atan, float, mod, vec2 } from "three/tsl";
import type { Node } from "three/webgpu";

const ARM = Math.PI / 3;

/** The little arms of each big one: where they start and how long they are, in shares of the reach. */
const BRANCHES = [
  { start: 0.36, length: 0.2 },
  { start: 0.56, length: 0.24 },
  { start: 0.76, length: 0.13 },
] as const;

const TO_SIDE = vec2(Math.cos(ARM), Math.sin(ARM));

/** A snowflake with its points at 1. What it gives is more than 0 inside the lines. */
export function drawSnowflake(
  spot: Node<"vec2">,
  width: Node<"float"> | number,
  turn: Node<"float"> | number = 0,
): Node<"float"> {
  const reach = spot.length();
  const angle = atan(spot.x, spot.y)
    .add(turn)
    .add(Math.PI * 8);
  const folded = mod(angle.add(ARM / 2), ARM)
    .sub(ARM / 2)
    .abs();

  // One half of one arm, lying along x. The others are the same one.
  const along = vec2(folded.cos(), folded.sin()).mul(reach);
  const arm = along.sub(vec2(along.x.clamp(0.1, 0.98), 0)).length();
  const heart = along.x.sub(0.2).abs().add(0.004);
  const lines = BRANCHES.map(({ start, length }) => {
    const branch = along.sub(vec2(start, 0));

    return branch.sub(TO_SIDE.mul(branch.dot(TO_SIDE).clamp(0, length))).length();
  });

  return float(1)
    .mul(width)
    .sub(lines.reduce((nearest, line) => nearest.min(line), arm.min(heart)));
}
