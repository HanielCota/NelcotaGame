import type { GroundPoint } from "./shapes";

const PIECES_TO_MEASURE = 200;

/** Catmull-Rom: a smooth way between the second and the third number. */
function between(
  share: number,
  [before, from, to, after]: [number, number, number, number],
): number {
  const leaving = (to - before) * 0.5;
  const arriving = (after - from) * 0.5;
  const squared = share * share;

  return (
    (2 * from - 2 * to + leaving + arriving) * (share * squared) +
    (-3 * from + 3 * to - 2 * leaving - arriving) * squared +
    leaving * share +
    from
  );
}

function pointOnCurve(points: readonly GroundPoint[], share: number): GroundPoint {
  const reach = (points.length - 1) * share;
  const index = Math.floor(reach);
  const from = points[index];

  if (from === undefined) {
    throw new Error("A curve needs at least one point.");
  }

  const before = points[index - 1] ?? from;
  const to = points[index + 1] ?? points.at(-1) ?? from;
  const after = points[index + 2] ?? points.at(-1) ?? from;

  return {
    x: between(reach - index, [before.x, from.x, to.x, after.x]),
    z: between(reach - index, [before.z, from.z, to.z, after.z]),
  };
}

/** Points of a smooth curve through the given ones, with about the same space between them. */
export function spacedPoints(points: readonly GroundPoint[], metersBetween: number): GroundPoint[] {
  const pieces = Array.from({ length: PIECES_TO_MEASURE + 1 }, (_, piece) =>
    pointOnCurve(points, piece / PIECES_TO_MEASURE),
  );
  const lengths = [0];
  let length = 0;

  pieces.slice(1).forEach((end, index) => {
    const start = pieces[index] ?? end;

    length += Math.hypot(end.x - start.x, end.z - start.z);
    lengths.push(length);
  });

  const count = Math.max(Math.ceil(length / metersBetween), 1); // a curve may go nowhere

  return Array.from({ length: count + 1 }, (_, index) => {
    const meters = (index / count) * length;
    const next = lengths.findIndex((reached) => reached >= meters);
    const end = Math.max(next === -1 ? PIECES_TO_MEASURE : next, 1);
    const start = lengths[end - 1] ?? 0;
    const inside = (meters - start) / Math.max((lengths[end] ?? length) - start, 1e-9);

    return pointOnCurve(points, Math.min((end - 1 + inside) / PIECES_TO_MEASURE, 1));
  });
}
