import { type HeroKind, TOP_LEVEL, type UpgradedMove } from "@nelcota/game";
import type { Profile } from "@nelcota/protocol";

import { showCoins } from "../../hud/coins/coin-counter";
import { HERO_LOOKS } from "../../hud/heroes/hero-looks";
import { createUpgradesPage } from "../../hud/upgrades/upgrades-page";
import type { ProfileLine } from "../../network/profile";

type Owned = Pick<Profile, "coins" | "levels">;

/**
 * What the person of this page has: their coins, and what they made better with them. Only the server
 * changes it, so the page never shows something before it is paid.
 */
export class Belongings {
  private readonly line: ProfileLine;
  private readonly page = createUpgradesPage((move, level) => {
    this.improve(move, level).catch(console.error);
  });
  private hero: HeroKind;
  /** Null while nobody is signed in. */
  private owned: Owned | null = null;
  /** The upgrade that is on its way to the server. */
  private payment: object | null = null;

  constructor(line: ProfileLine, hero: HeroKind) {
    this.line = line;
    this.hero = hero;
  }

  /** Null for the next person of this page, who finds nothing of the last one. */
  show(owned: Owned | null): void {
    this.owned = owned;
    this.payment = null;
    this.draw();
  }

  showCoins(coins: number): void {
    if (this.owned !== null) {
      this.owned = { ...this.owned, coins };
      this.draw();
    }
  }

  showHero(hero: HeroKind): void {
    this.hero = hero;
    this.draw();
  }

  private draw(): void {
    const { hero, owned, payment } = this;

    showCoins(owned?.coins ?? null);

    if (owned !== null) {
      this.page.show({
        hero,
        levels: owned.levels[hero],
        coins: owned.coins,
        isPaying: payment !== null,
      });
    }
  }

  private async improve(move: UpgradedMove, level: number): Promise<void> {
    const { owned, hero } = this;

    if (owned === null || this.payment !== null) {
      return;
    }

    const payment = {};

    this.payment = payment;
    this.page.tell("");
    this.draw();

    const bought = await this.line.improve({ hero, move, level });
    // The server may have done it and only the answer was lost, or another window spent the coins.
    const now = bought ?? (await this.line.read());

    // Meanwhile somebody else may have signed in.
    if (this.owned === null || this.payment !== payment) {
      return;
    }

    this.payment = null;
    this.owned = now ?? this.owned;
    this.draw();

    const { name } = HERO_LOOKS[hero].moves[move];
    const isDone = this.owned.levels[hero][move] >= level;
    const done = level === TOP_LEVEL ? `${name} no último nível.` : `${name} no nível ${level}.`;

    this.page.tell(isDone ? done : "Não deu para melhorar agora. Tente de novo.");
  }
}
