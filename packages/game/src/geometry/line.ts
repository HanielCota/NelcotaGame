import { clamp } from "./blend";
import { spacedPoints } from "./curve";
import { FAR_METERS, type GroundLine, type GroundPoint } from "./shapes";

const METERS_BETWEEN_POINTS = 1.2;

interface Segment {
  startX: number;
  startZ: number;
  alongX: number;
  alongZ: number;
  lengthSquared: number;
}

export interface TracedLine {
  halfWidth: number;
  segments: Segment[];
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

/** Turns the few points of a line into a smooth curve made of short segments. */
export function traceLine({ halfWidth, points }: GroundLine): TracedLine {
  const smooth = spacedPoints(points, METERS_BETWEEN_POINTS);
  const margin = halfWidth + FAR_METERS;

  return {
    halfWidth,
    segments: smooth.slice(1).map((end, index) => {
      const start = smooth[index] ?? end;
      const alongX = end.x - start.x;
      const alongZ = end.z - start.z;

      return {
        startX: start.x,
        startZ: start.z,
        alongX,
        alongZ,
        lengthSquared: Math.max(alongX * alongX + alongZ * alongZ, 1e-6),
      };
    }),
    minX: Math.min(...smooth.map((point) => point.x)) - margin,
    maxX: Math.max(...smooth.map((point) => point.x)) + margin,
    minZ: Math.min(...smooth.map((point) => point.z)) - margin,
    maxZ: Math.max(...smooth.map((point) => point.z)) + margin,
  };
}

/** Meters to the side of the line. Negative on it. */
export function distanceToLine(line: TracedLine, x: number, z: number): number {
  if (x < line.minX || x > line.maxX || z < line.minZ || z > line.maxZ) {
    return FAR_METERS;
  }

  let nearest = Infinity;

  for (const { startX, startZ, alongX, alongZ, lengthSquared } of line.segments) {
    const fromStartX = x - startX;
    const fromStartZ = z - startZ;
    const along = (fromStartX * alongX + fromStartZ * alongZ) / lengthSquared;
    const inside = clamp(along, 0, 1);
    const awayX = fromStartX - alongX * inside;
    const awayZ = fromStartZ - alongZ * inside;

    nearest = Math.min(nearest, awayX * awayX + awayZ * awayZ);
  }

  return Math.min(Math.sqrt(nearest) - line.halfWidth, FAR_METERS);
}

export function distanceToLines(lines: readonly TracedLine[], x: number, z: number): number {
  let nearest = FAR_METERS;

  for (const line of lines) {
    nearest = Math.min(nearest, distanceToLine(line, x, z));
  }

  return nearest;
}

const TURN_METERS = 1.5;

/**
 * Where the line goes to beside one point, 1 long. Every segment has a say, the nearest ones much
 * more, so the direction turns little by little and never jumps from one segment to the next.
 */
export function directionAlong(line: TracedLine, x: number, z: number): GroundPoint {
  let towardsX = 0;
  let towardsZ = 0;

  for (const { startX, startZ, alongX, alongZ } of line.segments) {
    const awayX = x - startX - alongX / 2;
    const awayZ = z - startZ - alongZ / 2;
    const say = 1 / (awayX * awayX + awayZ * awayZ + TURN_METERS) ** 3;

    towardsX += alongX * say;
    towardsZ += alongZ * say;
  }

  const length = Math.max(Math.hypot(towardsX, towardsZ), 1e-9);

  return { x: towardsX / length, z: towardsZ / length };
}
