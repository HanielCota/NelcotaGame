/** What somebody did in a match, from when they entered it. */
export interface Tally {
  /** The health that they took from enemies. The dummies of the ranch do not count. */
  readonly damage: number;
  /** Enemies who took the last blow from them. */
  readonly defeats: number;
  readonly falls: number;
  /** The health that they gave back to anybody, and the blows that they stopped. */
  readonly care: number;
  /** Everybody receives the same for each defeat, whoever gave the last blow. */
  readonly coins: number;
}

const NOTHING: Tally = { damage: 0, defeats: 0, falls: 0, care: 0, coins: 0 };

/** Counts for each person of a match. Who left it is forgotten. */
export class Tallies {
  private readonly tallies = new Map<string, Tally>();

  start(id: string): void {
    this.tallies.set(id, NOTHING);
  }

  forget(id: string): void {
    this.tallies.delete(id);
  }

  /** Who left may still have a wind blowing in the match, and it counts for nobody. */
  add(id: string, more: Partial<Tally>): void {
    const tally = this.tallies.get(id);

    if (tally === undefined) {
      return;
    }

    const { damage = 0, defeats = 0, falls = 0, care = 0, coins = 0 } = more;

    this.tallies.set(id, {
      damage: tally.damage + damage,
      defeats: tally.defeats + defeats,
      falls: tally.falls + falls,
      care: tally.care + care,
      coins: tally.coins + coins,
    });
  }

  addToAll(more: Partial<Tally>): void {
    for (const id of this.tallies.keys()) {
      this.add(id, more);
    }
  }

  /** As it is now. What happens later does not change it. */
  copy(): ReadonlyMap<string, Tally> {
    return new Map(this.tallies);
  }
}
