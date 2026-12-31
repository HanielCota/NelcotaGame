import type { Horde } from "../enemies/horde";
import { type GroundPoint, metersBetween } from "../geometry/shapes";
import { landOf } from "../map/lands/lands";
import { SUN_SLAB_RADIUS } from "../map/stone-circle";
import type { MatchEvent } from "../match-event";
import type { Phase } from "../phase";
import type { Player } from "../players/player";
import { isFallen } from "../players/vitals/health";
import { stepsIn } from "../time";
import { BoundTrees } from "./bound-trees";

/** With the four trees free, the sun of the altar calls the last boss. */
export const RITUAL = {
  /** From the middle of the sun. A body over its border is still on it. */
  reach: SUN_SLAB_RADIUS + 0.2,
  /** With the whole group on it. */
  groupSeconds: 5,
  /** With somebody missing, or on the ground. */
  partSeconds: 15,
  /** From the full sun to the last boss: the light runs to the great tree, which shakes. */
  wakingSeconds: 3.6,
  /** The cashews that try to stop it come this soon, and again after this long. */
  firstGuestsSeconds: 1,
  guestsSeconds: 5,
} as const;

/** The whole group goes this many times faster. */
const GROUP_PACE = RITUAL.partSeconds / RITUAL.groupSeconds;

/** After the last boss appears, the steps go on for this long, for who draws the tree getting calm. */
const CALM_SECONDS = 3;

/** What everybody knows about the last boss that still sleeps. */
export interface Rite {
  /** From 0 to 1, how much of the sun is full. */
  readonly share: number;
  /** Steps since the sun was full. Null before that. */
  readonly wakingSteps: number | null;
}

/** Where the sun of this phase is: the middle of the floor of the last fight. */
export function altarOf(phase: Phase): GroundPoint {
  const { x, z } = landOf(phase).arena;

  return { x, z };
}

export function isOnAltar(altar: GroundPoint, body: GroundPoint): boolean {
  return metersBetween(altar, body) <= RITUAL.reach;
}

/** The bound trees of a phase and what comes after them. */
export class Ritual {
  readonly trees: BoundTrees;
  private readonly altar: GroundPoint;
  /** Steps of the slow pace. The whole group makes more than one in each step. */
  private progress = 0;
  /** Steps since somebody started it. */
  private steps = 0;
  private wakingSteps: number | null = null;

  constructor(phase: Phase) {
    this.trees = new BoundTrees(phase);
    this.altar = altarOf(phase);
  }

  read(): Rite {
    return {
      share: Math.min(this.progress / stepsIn(RITUAL.partSeconds), 1),
      wakingSteps: this.wakingSteps,
    };
  }

  step(players: ReadonlyMap<string, Player>, horde: Horde, events: MatchEvent[]): void {
    this.trees.step();

    if (!this.trees.areFree) {
      return;
    }

    if (this.wakingSteps !== null) {
      this.wake(this.wakingSteps, horde);

      return;
    }

    this.fill([...players.values()], horde, events);
  }

  private fill(people: readonly Player[], horde: Horde, events: MatchEvent[]): void {
    const present = people.filter((player) => !isFallen(player) && isOnAltar(this.altar, player));

    if (present.length === 0) {
      this.progress = 0;
      this.steps = 0;

      return;
    }

    this.steps += 1;
    this.progress += present.length === people.length ? GROUP_PACE : 1;

    if (this.progress >= stepsIn(RITUAL.partSeconds)) {
      this.wakingSteps = 0;
      events.push({ kind: "sunFilled", ...this.altar });

      return;
    }

    if (this.steps % stepsIn(RITUAL.guestsSeconds) === stepsIn(RITUAL.firstGuestsSeconds)) {
      horde.callGuests();
    }
  }

  private wake(before: number, horde: Horde): void {
    if (before >= stepsIn(RITUAL.wakingSeconds + CALM_SECONDS)) {
      return;
    }

    this.wakingSteps = before + 1;

    if (this.wakingSteps === stepsIn(RITUAL.wakingSeconds)) {
      horde.callLast();
    }
  }
}
