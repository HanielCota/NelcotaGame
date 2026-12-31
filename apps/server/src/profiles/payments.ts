import type { Wallets } from "./wallets";

/** The prizes of the matches, which wait here for a moment so that many defeats become one write. */
export class Payments {
  private readonly wallets: Wallets;
  private owed = new Map<string, number>();

  constructor(wallets: Wallets) {
    this.wallets = wallets;
  }

  /** The same coins for each one of these people. */
  promise(players: Iterable<string>, coins: number): void {
    for (const player of players) {
      this.owed.set(player, (this.owed.get(player) ?? 0) + coins);
    }
  }

  /** No timer remains to retry after shutdown. Leave persistent failures for the next start. */
  async finish(): Promise<void> {
    for (const delay of [50, 150]) {
      try {
        this.settle();

        return;
      } catch {
        // eslint-disable-next-line no-await-in-loop -- only retry after the previous write failed
        await Bun.sleep(delay);
      }
    }

    try {
      this.settle();
    } catch (error) {
      this.wallets.defer(this.owed);
      this.owed.clear();

      throw error;
    }
  }

  /** Writes what is owed, and tells how many coins each one has now. If it fails, it stays owed. */
  settle(): ReadonlyMap<string, number> {
    if (this.owed.size === 0) {
      return new Map();
    }

    const paid = this.wallets.pay(this.owed);

    this.owed = new Map();

    return paid;
  }
}
