import {
  HEROES,
  type HeroKind,
  type OutfitName,
  TOP_LEVEL,
  type UpgradedMove,
} from "@nelcota/game";
import type { Goods, Profile, ShopOrder } from "@nelcota/protocol";

import { showCoins } from "../../hud/coins/coin-counter";
import { HERO_LOOKS } from "../../hud/heroes/hero-looks";
import { createShopPage } from "../../hud/shop/shop-page";
import { describeServed, isServed, NOT_SERVED } from "../../hud/shop/shop-text";
import { createUpgradesPage } from "../../hud/upgrades/upgrades-page";
import type { ProfileLine } from "../../network/profile";

type Owned = Pick<Profile, "coins" | "levels" | "goods">;

/** Something that the server gives, usually for coins. */
interface Payment {
  readonly ask: () => Promise<Profile | null>;
  readonly isDone: (owned: Owned) => boolean;
  readonly tell: (text: string) => void;
  readonly done: string;
  readonly failed: string;
}

function hasChanged(before: Goods["worn"], now: Goods["worn"]): boolean {
  return HEROES.some((hero) => before[hero] !== now[hero]);
}

/**
 * What the person of this page has: their coins, and what they bought with them. Only the server
 * changes it, so the page never shows something before it is paid.
 */
export class Belongings {
  private readonly line: ProfileLine;
  private readonly onDress: () => void;
  private readonly upgrades = createUpgradesPage((move, level) => {
    this.improve(move, level).catch(console.error);
  });
  private readonly shop = createShopPage((order) => {
    this.order(order).catch(console.error);
  });
  private hero: HeroKind;
  /** Null while nobody is signed in. */
  private owned: Owned | null = null;
  /** What is on its way to the server. */
  private payment: Payment | null = null;
  private refreshNumber = 0;

  /** `onDress` hears that a hero of theirs changed clothes. */
  constructor(line: ProfileLine, hero: HeroKind, onDress: () => void) {
    this.line = line;
    this.hero = hero;
    this.onDress = onDress;
  }

  readOutfit(hero: HeroKind): OutfitName | null {
    return this.owned?.goods.worn[hero] ?? null;
  }

  /** Null for the next person of this page, who finds nothing of the last one. */
  show(owned: Owned | null): void {
    this.refreshNumber += 1;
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

  /** The matches use up the drinks, and only the server counts them. */
  async refresh(): Promise<void> {
    const { owned } = this;
    const refresh = ++this.refreshNumber;

    if (owned === null || this.payment !== null) {
      return;
    }

    const now = await this.line.read();

    // Meanwhile somebody else may have signed in, or bought something.
    if (now !== null && this.owned !== null && this.refreshNumber === refresh) {
      this.owned = this.owned === owned ? now : { ...now, coins: this.owned.coins };
      this.draw();
    }
  }

  private draw(): void {
    const { hero, owned, payment } = this;

    showCoins(owned?.coins ?? null);

    if (owned === null) {
      return;
    }

    const { coins, levels, goods } = owned;
    const isPaying = payment !== null;

    this.upgrades.show({ hero, levels: levels[hero], coins, isPaying });
    this.shop.show({ goods, coins, isPaying });
  }

  private async improve(move: UpgradedMove, level: number): Promise<void> {
    const { hero } = this;
    const { name } = HERO_LOOKS[hero].moves[move];

    await this.pay({
      ask: async () => await this.line.improve({ hero, move, level }),
      isDone: ({ levels }) => levels[hero][move] >= level,
      tell: this.upgrades.tell,
      done: level === TOP_LEVEL ? `${name} no último nível.` : `${name} no nível ${level}.`,
      failed: "Não deu para melhorar agora. Tente de novo.",
    });
  }

  private async order(order: ShopOrder): Promise<void> {
    await this.pay({
      ask: async () => await this.line.order(order),
      isDone: ({ goods }) => isServed(order, goods),
      tell: this.shop.tell,
      done: describeServed(order),
      failed: NOT_SERVED,
    });
  }

  private async confirm(payment: Payment, before: Owned): Promise<Owned | null> {
    const bought = await payment.ask();

    if (this.owned === null || this.payment !== payment) {
      return null;
    }

    // The server may have done it and only the answer was lost, or another window spent the coins.
    const received = this.owned;
    if (bought !== null && received === before) {
      return bought;
    }

    const now = await this.line.read();

    if (this.owned === null || now === null) {
      return bought === null || this.owned === null ? null : { ...bought, coins: this.owned.coins };
    }

    return received === this.owned ? now : { ...now, coins: this.owned.coins };
  }

  private async pay(payment: Payment): Promise<void> {
    const before = this.owned;

    if (before === null || this.payment !== null) {
      return;
    }

    this.refreshNumber += 1;
    this.payment = payment;
    payment.tell("");
    this.draw();

    const now = await this.confirm(payment, before).catch((error: unknown) => {
      console.error(error);

      return null;
    });

    // Meanwhile somebody else may have signed in.
    if (this.owned === null || this.payment !== payment) {
      return;
    }

    this.payment = null;
    this.owned = now ?? this.owned;
    this.draw();
    payment.tell(payment.isDone(this.owned) ? payment.done : payment.failed);

    if (hasChanged(before.goods.worn, this.owned.goods.worn)) {
      this.onDress();
    }
  }
}
