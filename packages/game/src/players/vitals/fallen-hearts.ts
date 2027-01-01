import { BLESSING_NUMBERS, blessingOf, shareOf } from "../../blessings/blessings";
import type { GroundPoint } from "../../geometry/shapes";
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
  drop({ x, z }: GroundPoint, winner?: Player): void {
    const more = winner === undefined ? 0 : shareOf(winner, "harvest");

    if (this.chance() < HEART.chance + more) {
      this.now = [...this.now, { id: this.createId(), x, z, steps: 0 }];
    }
  }

  /** Lets one step pass, and heals who took one. */
  step(players: Map<string, Player>): MatchEvent[] {
    const events: MatchEvent[] = [];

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
