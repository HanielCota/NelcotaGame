import { isEnemy } from "../../enemies/enemy";
import type { Horde } from "../../enemies/horde";
import { metersBetween } from "../../geometry/shapes";
import type { MatchEvent } from "../../match-event";
import { mostHealthOf, type Player } from "../../players/player";
import { gatherPower } from "../../players/power";
import { coverPlayer } from "../../players/vitals/barrier";
import { isFallen } from "../../players/vitals/health";
import { healPlayer } from "../../players/vitals/hearts";
import type { Tallies } from "../../tallies";
import { stepsIn } from "../../time";
import { isNow } from "../action";
import type { Foe } from "../foe";
import { damageWith } from "../upgrades";
import { EMBER_CLOAK, POWER_OF_CARE } from "./bonfire-skills";
import { HEARTH, type Hearth, isBeating, isWarmedBy } from "./hearth";

/** What somebody does for the others: the health that they give back, and the blows that they stop. */
export class Care {
  /** The same map of the match: caring changes who is in it. */
  private readonly players: Map<string, Player>;
  private readonly tallies: Tallies;

  constructor(players: Map<string, Player>, tallies: Tallies) {
    this.players = players;
    this.tallies = tallies;
  }

  /** Counts it for who cared, and brings their strongest move closer. */
  credit(who: string, health: number, events: MatchEvent[]): void {
    this.tallies.add(who, { care: health });
    gatherPower(this.players, who, { power: health * POWER_OF_CARE }, events);
  }

  /**
   * The embers that took a blow count for who gave them, and set who struck on fire. To stand
   * beside a dummy is no care for anybody.
   */
  thankOwner(
    { barrier }: Player,
    after: Player,
    hit: { striker: Foe; horde: Horde },
    events: MatchEvent[],
  ): void {
    const held = (barrier?.health ?? 0) - (after.barrier?.health ?? 0);

    const owner = barrier?.owner ?? null;

    if (owner !== null && held > 0 && isEnemy(hit.striker)) {
      this.credit(owner, held, events);
      hit.horde.blaze(hit.striker.id, owner);
    }
  }

  /** Covers everybody around who opens the cloak in this step. */
  cover(who: string, events: MatchEvent[]): void {
    const owner = this.players.get(who);

    if (owner?.action.kind !== "emberCloak" || !isNow(owner.action, EMBER_CLOAK.opensAt)) {
      return;
    }

    const health = damageWith(owner.levels.parry, EMBER_CLOAK.holds);
    const barrier = { owner: who, health, steps: stepsIn(EMBER_CLOAK.lasts) };

    for (const [id, player] of this.players) {
      if (isFallen(player) || metersBetween(owner, player) > EMBER_CLOAK.reach) {
        continue;
      }

      const covered = coverPlayer(player, barrier);

      if (covered !== player) {
        this.players.set(id, covered);
        events.push({ kind: "covered", who: id, health, x: player.x, z: player.z });
      }
    }
  }

  /** Each person only takes the warmth of one hearth, so two of them never add up. */
  warm(hearths: readonly Hearth[], events: MatchEvent[]): void {
    if (hearths.length === 0) {
      return;
    }

    for (const [id, player] of this.players) {
      const hearth = hearths.find((one) => isWarmedBy(one, player));

      if (hearth !== undefined && isBeating(hearth) && !isFallen(player)) {
        this.heal(id, player, hearth.owner, events);
      }
    }
  }

  private heal(id: string, player: Player, owner: string, events: MatchEvent[]): void {
    if (player.health >= mostHealthOf(player)) {
      return;
    }

    // Who left the match may still have a hearth burning in it.
    const level = this.players.get(owner)?.levels.whirlwind ?? 0;
    const healed = healPlayer(player, damageWith(level, HEARTH.heals));
    const health = healed.health - player.health;

    this.players.set(id, healed);
    events.push({ kind: "healed", who: id, health, x: player.x, z: player.z });
    this.credit(owner, health, events);
  }
}
