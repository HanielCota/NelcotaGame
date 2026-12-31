import { type Object3D, Vector3 } from "three";

/** For how long a shot goes from the sphere to the way that the match gives it. */
export const JOINS_SECONDS = 0.2;

/** How a shot of the scepter leaves the sphere of the void. */
export interface OrbBirth {
  /** From where the match has it to the sphere, in the first picture of the shot. In meters. */
  readonly lead: Vector3;
  /** How old it was in that picture. A shot of the server may arrive a little late. */
  readonly bornAt: number;
}

export interface Shot {
  readonly id: string;
  readonly owner: string;
  readonly seconds: number;
}

/** The share of the lead that is still there. It bends little by little, and never makes a corner. */
export function leadLeft(age: number): number {
  return (1 - Math.min(Math.max(age / JOINS_SECONDS, 0), 1)) ** 2;
}

/**
 * The match throws every shot from the middle of the body, and only the page knows where the sphere
 * is. So each one starts at the sphere, wherever the hand is, and joins its real way at once.
 */
export class OrbBirths {
  private readonly orbOf: (owner: string) => Object3D | null;
  private births = new Map<string, OrbBirth>();

  constructor(orbOf: (owner: string) => Object3D | null) {
    this.orbOf = orbOf;
  }

  /** Forgets the shots that are gone. */
  keep(shots: readonly Shot[]): void {
    const now = new Set(shots.map(({ id }) => id));

    for (const id of this.births.keys()) {
      if (!now.has(id)) {
        this.births.delete(id);
      }
    }
  }

  /** The place is where the match has the shot now. */
  of({ id, owner, seconds }: Shot, place: Vector3): OrbBirth {
    const known = this.births.get(id);

    if (known !== undefined) {
      return known;
    }

    const lead = this.orbOf(owner)?.getWorldPosition(new Vector3()).sub(place) ?? new Vector3();
    const birth = { lead, bornAt: seconds };

    this.births.set(id, birth);

    return birth;
  }
}
