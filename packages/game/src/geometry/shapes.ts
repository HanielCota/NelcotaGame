/** Beyond this distance, in meters, nobody needs to know how far something is. */
export const FAR_METERS = 6;

/** A point of the ground, in meters. X grows to the east and Z to the south. */
export interface GroundPoint {
  x: number;
  z: number;
}

/** A shape on the ground: round when both sizes are the same. */
export interface GroundArea extends GroundPoint {
  radiusX: number;
  radiusZ: number;
}

export interface GroundLine {
  halfWidth: number;
  points: GroundPoint[];
}

/** Something that stands on the ground, turned around itself. */
export interface Placement extends GroundPoint {
  y?: number;
  turn?: number;
  scale?: number;
}

export function pointsOf(coordinates: [x: number, z: number][]): GroundPoint[] {
  return coordinates.map(([x, z]) => ({ x, z }));
}

export function disc(x: number, z: number, radius: number): GroundArea {
  return { x, z, radiusX: radius, radiusZ: radius };
}

/** 0 looks to the south and a quarter of a turn looks to the east. */
export function pointAhead(from: GroundPoint, heading: number, meters: number): GroundPoint {
  return { x: from.x + Math.sin(heading) * meters, z: from.z + Math.cos(heading) * meters };
}

export function headingTo(from: GroundPoint, to: GroundPoint): number {
  return Math.atan2(to.x - from.x, to.z - from.z);
}

/** The length of a way. `Math.hypot` is slower, and the language lets each browser round it differently. */
export function lengthOf(x: number, z: number): number {
  return Math.sqrt(x * x + z * z);
}

export function metersBetween(one: GroundPoint, other: GroundPoint): number {
  return lengthOf(one.x - other.x, one.z - other.z);
}

/** 0 in the middle of the area, 1 on its edge and more outside. */
export function reachIn(area: GroundArea, x: number, z: number): number {
  const acrossX = (x - area.x) / area.radiusX;
  const acrossZ = (z - area.z) / area.radiusZ;

  return Math.sqrt(acrossX * acrossX + acrossZ * acrossZ);
}

/** Meters to the edge of the area. Negative inside it. */
export function distanceToArea(area: GroundArea, x: number, z: number): number {
  return Math.min((reachIn(area, x, z) - 1) * Math.min(area.radiusX, area.radiusZ), FAR_METERS);
}

export function distanceToAreas(areas: readonly GroundArea[], x: number, z: number): number {
  let nearest = FAR_METERS;

  for (const area of areas) {
    nearest = Math.min(nearest, distanceToArea(area, x, z));
  }

  return nearest;
}
