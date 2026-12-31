import { type Foe, gapTo } from "../combat/foe";
import type { Strike } from "../combat/strikes";
import type { MatchEvent } from "../match-event";
import { mostHealthOf, type Player } from "../players/player";
import { isFallen } from "../players/vitals/health";
import { healPlayer } from "../players/vitals/hearts";
import { type Blessing, BLESSING_NUMBERS, blessingOf, type Gifts, NO_GIFTS } from "./blessings";
import { Embers } from "./embers";
import { giveChoices, takeBlessing } from "./offers";

interface OwnedStrike {
  readonly who: string;
  readonly strike: Strike;
}

/** Only the place: pages refuse a message with more. */
function placeOf({ x, z }: Foe): Strike["to"] {
  return { x, z };
}

interface Kept {
  readonly given: number;
  readonly gifts: ReadonlyMap<string, Gifts>;
}

/** Who has which blessings in a match, and what the blessings do by themselves. */
export class Miracles {
  /** The same map of the match: a blessing changes who is in it. */
  private readonly players: Map<string, Player>;
  private readonly chance: () => number;
  private embers = new Embers();
  /** How many blows of each person hit somebody since their last lightning. */
  private readonly blows = new Map<string, number>();
  /** How many times each person could already choose. */
  private given = 0;
  private news: MatchEvent[] = [];
  /** What everybody had when the phase started. */
  private kept: Kept = { given: 0, gifts: new Map() };

  constructor(players: Map<string, Player>, chance: () => number) {
    this.players = players;
    this.chance = chance;
  }

  /** For who enters now. The bosses that already fell count for them too. */
  welcome(): Gifts {
    return giveChoices(NO_GIFTS, this.given, this.chance);
  }

  /** A boss fell, and everybody chooses once more. */
  give(): void {
    this.given += 1;

    for (const [id, player] of this.players) {
      this.players.set(id, { ...player, gifts: giveChoices(player.gifts, 1, this.chance) });
    }
  }

  /** From now on, losing the phase takes nothing of what everybody already has. */
  keep(): void {
    this.kept = {
      given: this.given,
      gifts: new Map([...this.players].map(([id, { gifts }]) => [id, gifts])),
    };
  }

  /** The phase was lost, and with it everything that its bosses gave. */
  loseLatest(): void {
    this.given = this.kept.given;

    for (const [id, player] of this.players) {
      // Who entered in the middle of the phase only keeps the choices of the phases before it.
      this.players.set(id, { ...player, gifts: this.kept.gifts.get(id) ?? this.welcome() });
    }
  }

  choose(who: string, blessing: Blessing): void {
    const player = this.players.get(who);

    if (player === undefined) {
      return;
    }

    const gifts = takeBlessing(player.gifts, blessing, this.chance);

    if (gifts === player.gifts) {
      return;
    }

    const { x, z } = player;

    this.players.set(who, { ...player, gifts });
    this.news.push({ kind: "blessed", who, blessing, x, z });
  }

  /** What was chosen between two steps. */
  takeNews(): MatchEvent[] {
    const { news } = this;

    this.news = [];

    return news;
  }

  /** The lightning that a blow calls, or null. It also lights who took the blow. */
  answer(who: string, { kind, hits }: Strike, readFoes: () => readonly Foe[]): Strike | null {
    const player = this.players.get(who);
    const [first] = hits;

    // What comes from a blessing never calls another one, or it would have no end.
    if (player === undefined || first === undefined || kind === "ember" || kind === "thunder") {
      return null;
    }

    const heat = blessingOf(player, "embers");

    if (heat > 0) {
      for (const { foe } of hits) {
        this.embers.light(foe.id, who, heat);
      }
    }

    return this.callThunder(who, blessingOf(player, "thunder"), first.foe, readFoes);
  }

  /** The blows of the fires in this step. Who nobody can reach anymore stops burning. */
  burn(foes: readonly Foe[]): OwnedStrike[] {
    return this.embers.step().flatMap(({ who, foe: id, damage }) => {
      const foe = foes.find((one) => one.id === id);

      if (foe === undefined) {
        this.embers.putOut(id);

        return [];
      }

      const place = placeOf(foe);

      return [{ who, strike: { kind: "ember", from: place, to: place, hits: [{ foe, damage }] } }];
    });
  }

  /** Everybody who burned is gone. */
  putOut(): void {
    this.embers = new Embers();
  }

  /** The health of who gave the last blow to somebody. */
  drinkSap(who: string): MatchEvent[] {
    const player = this.players.get(who);
    const level = player === undefined ? 0 : blessingOf(player, "sap");

    if (player === undefined || level === 0 || isFallen(player)) {
      return [];
    }

    if (player.health >= mostHealthOf(player)) {
      return [];
    }

    const healed = healPlayer(player, BLESSING_NUMBERS.sap.health * level);
    const { x, z } = player;

    this.players.set(who, healed);

    return [{ kind: "healed", who, health: healed.health - player.health, x, z }];
  }

  forget(who: string): void {
    this.blows.delete(who);
  }

  private callThunder(
    who: string,
    level: number,
    target: Foe,
    readFoes: () => readonly Foe[],
  ): Strike | null {
    if (level === 0) {
      return null;
    }

    const { damage, everyBlows, reach } = BLESSING_NUMBERS.thunder;
    const blows = ((this.blows.get(who) ?? 0) + 1) % everyBlows;

    this.blows.set(who, blows);

    if (blows > 0) {
      return null;
    }

    const place = placeOf(target);
    const hits = readFoes()
      .filter((foe) => gapTo(place, foe) <= reach)
      .map((foe) => ({ foe, damage: damage * level }));

    return { kind: "thunder", from: place, to: place, hits };
  }
}
