import { type GroundPoint, type Land, LANDS } from "@nelcota/game";

import { PICTURE_RADIUS } from "./map-picture";

/** The map is known in squares of this size, in meters. */
const CELL_METERS = 2;

/** Who walks gets to know everything this close. */
export const SIGHT_METERS = 11;

/** Squares on each side of the map. */
export const CELLS = Math.ceil((PICTURE_RADIUS * 2) / CELL_METERS);

function cellOf(meters: number): number {
  return Math.floor((meters + PICTURE_RADIUS) / CELL_METERS);
}

/** The middle of a square. */
function metersOf(cell: number): number {
  return (cell + 0.5) * CELL_METERS - PICTURE_RADIUS;
}

/** The places where somebody has already been, in one match. */
export class Exploration {
  private readonly known = new Set<number>();
  /** How many of the known squares can be walked on, and how many there are. */
  private walked = 0;
  private readonly walkable: number;
  private lastCell = -1;

  /** Of the land that is being discovered. */
  constructor(private readonly land: Pick<Land, "middle" | "walkRadius"> = LANDS.meadow) {
    let walkable = 0;

    for (let cell = 0; cell < CELLS * CELLS; cell += 1) {
      walkable += Number(this.isWalkable(cell));
    }

    this.walkable = walkable;
  }

  /** From 0, nothing, to 1, the whole map. */
  get share(): number {
    return this.walked / this.walkable;
  }

  /** Each square goes from the west to the east, and then to the south. */
  isKnownCell(cell: number): boolean {
    return this.known.has(cell);
  }

  isKnown(point: GroundPoint): boolean {
    const { x, z } = this.fromMiddle(point);

    return this.known.has(cellOf(z) * CELLS + cellOf(x));
  }

  /** Tells if there was something new to see from here. */
  visit(point: GroundPoint): boolean {
    const { x, z } = this.fromMiddle(point);
    const here = cellOf(z) * CELLS + cellOf(x);

    if (here === this.lastCell) {
      return false;
    }

    const before = this.known.size;

    this.lastCell = here;

    for (let row = cellOf(z - SIGHT_METERS); row <= cellOf(z + SIGHT_METERS); row += 1) {
      for (let column = cellOf(x - SIGHT_METERS); column <= cellOf(x + SIGHT_METERS); column += 1) {
        if (Math.hypot(metersOf(column) - x, metersOf(row) - z) <= SIGHT_METERS) {
          this.learn(column, row);
        }
      }
    }

    return this.known.size > before;
  }

  private fromMiddle({ x, z }: GroundPoint): GroundPoint {
    const { middle } = this.land;

    return { x: x - middle.x, z: z - middle.z };
  }

  private isWalkable(cell: number): boolean {
    const x = metersOf(cell % CELLS);
    const z = metersOf(Math.floor(cell / CELLS));

    return Math.hypot(x, z) <= this.land.walkRadius;
  }

  private learn(column: number, row: number): void {
    const cell = row * CELLS + column;

    if (column < 0 || column >= CELLS || row < 0 || row >= CELLS || this.known.has(cell)) {
      return;
    }

    this.known.add(cell);
    this.walked += Number(this.isWalkable(cell));
  }
}
