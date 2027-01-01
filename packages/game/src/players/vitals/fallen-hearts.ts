import { BLESSING_NUMBERS, blessingOf, shareOf } from "../../blessings/blessings";
import type { Enemy } from "../../enemies/enemy";
import { ENEMIES } from "../../enemies/traits";
import { type GroundPoint, headingTo, pointAhead } from "../../geometry/shapes";
import type { MatchEvent } from "../../match-event";
import type { Player } from "../player";
import { canTakeHeart, healPlayer, HEART, type Heart, stepHeart } from "./hearts";

/** The hearts on the ground of a match, and who takes them. */
export class FallenHearts {
  now: Heart[] = [];
  private readonly chance: () => number;
  private readonly createId: () => string;

  constructor(chance: () => number, createId: () => string) {
    this.chance = chance;
    this.createId = createId;
  }

  /** Some enemies leave one where they fell, more often for who has the harvest. */
  drop(place: GroundPoint, winner?: Player): void {
    const more = winner === undefined ? 0 : shareOf(winner, "harvest");

    if (this.chance() < HEART.chance + more) {
      this.leave(place);
    }
  }

  /** Who fights a boss alone has no friend to lift or heal them, so its roar always leaves one. */
  private help(players: ReadonlyMap<string, Player>, boss: Enemy | undefined): void {
    const [player, friend] = players.values();

    if (player === undefined || friend !== undefined || boss === undefined) {
      return;
    }

    if (ENEMIES[boss.kind].isRooted) {
      return;
    }

    // On the side of who needs it, and never under the body of the boss.
    this.leave(pointAhead(boss, headingTo(boss, player), boss.radius + HEART.reach));
  }

  private leave({ x, z }: GroundPoint): void {
    this.now = [...this.now, { id: this.createId(), x, z, steps: 0 }];
  }

  /** Lets one step pass, with what happened in it, and heals who took one. */
  step(
    players: Map<string, Player>,
    news: readonly MatchEvent[],
    enemies: readonly Enemy[],
  ): MatchEvent[] {
    const events: MatchEvent[] = [];
    const roar = news.find(({ kind }) => kind === "enraged");

    if (roar?.kind === "enraged") {
      this.help(
        players,
        enemies.find(({ id }) => id === roar.foe),
      );
    }

    this.now = this.now
      .map(stepHeart)
      .filter((heart) => heart !== null)
      .filter((heart) => {
        const taken = this.take(heart, players);

        events.push(...taken);

        return taken.length === 0;
      });

    return events;
  }

  private take(heart: Heart, players: Map<string, Player>): MatchEvent[] {
    const taker = [...players].find(([, player]) => canTakeHeart(heart, player));

    if (taker === undefined) {
      return [];
    }

    const [who, player] = taker;
    const more = BLESSING_NUMBERS.coffee.health * blessingOf(player, "coffee");
    const healed = healPlayer(player, HEART.heals + more);
    const { x, z } = player;

    players.set(who, healed);

    return [{ kind: "healed", who, health: healed.health - player.health, x, z }];
  }
}
