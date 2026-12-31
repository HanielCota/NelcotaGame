import type { Foe } from "../combat/foe";
import type { Strike } from "../combat/strikes";
import { STRIKE_EFFECTS } from "../combat/strikes";
import { ROSTERS } from "../enemies/bosses";
import type { BossKind } from "../enemies/traits";
import { landOf } from "../map/lands/lands";
import type { MatchEvent } from "../match-event";
import type { Phase } from "../phase";
import { stepsIn } from "../time";

/**
 * Each mini boss holds the strength of the great tree in a small one beside it, inside a bark that
 * looks like the boss.
 */
export const BARK = {
  radius: 0.95,
  /** For how long one person alone hits it. */
  seconds: 4,
} as const;

/**
 * Each blow takes away the time since the last blow of the same person, between these two. So every
 * hero needs about the same time, whether their blows are quick or slow, strong or weak.
 */
const SHORTEST_BLOW_SECONDS = 1 / 30;
const FIRST_BLOW_SECONDS = 0.45;
const LONGEST_BLOW_SECONDS = 0.8;

/** What everybody sees of a tree. Its place is in the map. */
export interface BoundTree {
  readonly boss: BossKind;
  /** The steps of blows that the bark still stands. 0 when the tree is free. */
  readonly bark: number;
}

/** The bark as something that a blade can reach. */
export interface BarkFoe extends Foe {
  readonly boss: BossKind;
}

function barkOf(phase: Phase, boss: BossKind): BarkFoe {
  const { name, boundTrees } = landOf(phase);
  const place = boundTrees[boss];

  if (place === undefined) {
    throw new Error(`The land "${name}" has no bound tree for "${boss}".`);
  }

  return { id: `bark-${boss}`, boss, x: place.x, z: place.z, radius: BARK.radius };
}

/** The barks that somebody can break now: the boss of each one is already defeated. */
export function readOpenBarks(
  phase: Phase,
  trees: readonly BoundTree[],
  defeatedBosses: readonly BossKind[],
): BarkFoe[] {
  return trees
    .filter(({ boss, bark }) => bark > 0 && defeatedBosses.includes(boss))
    .map(({ boss }) => barkOf(phase, boss));
}

function isBark(foe: Foe): foe is BarkFoe {
  return "boss" in foe;
}

function holdTrees(phase: Phase): BoundTree[] {
  return ROSTERS[phase].minis.map((boss) => ({ boss, bark: stepsIn(BARK.seconds) }));
}

/** The four trees of a phase. */
export class BoundTrees {
  now: readonly BoundTree[];
  /** The steps since the last blow of each person. */
  private readonly rests = new Map<string, number>();

  constructor(private readonly phase: Phase) {
    this.now = holdTrees(phase);
  }

  get areFree(): boolean {
    return this.now.every(({ bark }) => bark === 0);
  }

  /** Every bark that still stands. A blow on a held one only makes it shine. */
  readBarks(): BarkFoe[] {
    return this.now.filter(({ bark }) => bark > 0).map(({ boss }) => barkOf(this.phase, boss));
  }

  /** Lets one step pass. */
  step(): void {
    for (const [who, steps] of this.rests) {
      this.rests.set(who, steps + 1);
    }
  }

  /** Takes the barks out of a blow, so they give no coins, no power and no combo. */
  receive(
    who: string,
    strike: Strike,
    defeatedBosses: readonly BossKind[],
    events: MatchEvent[],
  ): Strike {
    const struck = strike.hits.map(({ foe }) => foe).filter(isBark);

    if (struck.length === 0) {
      return strike;
    }

    // A wound, a fire or a bat does not break wood.
    if (!STRIKE_EFFECTS[strike.kind].isQuiet) {
      const force = this.forceOf(who);

      for (const bark of struck) {
        this.strike(who, bark, defeatedBosses.includes(bark.boss) ? force : 0, events);
      }
    }

    return { ...strike, hits: strike.hits.filter(({ foe }) => !isBark(foe)) };
  }

  /** How many steps of bark this blow takes away. */
  private forceOf(who: string): number {
    const rest = this.rests.get(who);

    this.rests.set(who, 0);

    if (rest === undefined || rest > stepsIn(LONGEST_BLOW_SECONDS) * 2) {
      return stepsIn(FIRST_BLOW_SECONDS);
    }

    return Math.min(Math.max(rest, stepsIn(SHORTEST_BLOW_SECONDS)), stepsIn(LONGEST_BLOW_SECONDS));
  }

  private strike(who: string, { boss, x, z }: BarkFoe, force: number, events: MatchEvent[]): void {
    const tree = this.now.find((one) => one.boss === boss);

    // Another blow of the same step may have just freed it.
    if (tree === undefined || tree.bark === 0) {
      return;
    }

    const bark = Math.max(tree.bark - force, 0);

    this.now = this.now.map((one) => (one.boss === boss ? { boss, bark } : one));
    events.push({ kind: "barkStruck", who, boss, isCracked: force > 0, x, z });

    if (bark === 0) {
      events.push({ kind: "treeFreed", who, boss, x, z });
    }
  }
}
