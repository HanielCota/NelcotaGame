import { ATTACKS } from "../../enemies/attacks/attacks";
import { isOnMud, type Puddle } from "../../enemies/ground/puddles";
import { ENEMIES, type EnemyKind, outburstOf } from "../../enemies/traits";
import type { MatchEvent } from "../../match-event";
import { isDodging, mostHealthOf, type Player, SAP } from "../../players/player";
import { soakPlayer } from "../../players/vitals/ailments";
import { canBeHurt } from "../../players/vitals/health";
import type { LandedBlow } from "./late-blows";

/**
 * Takes some of the most health that a poisoned body can have, as many times as it can, when the
 * blow does this.
 */
export function sapPoisoned(
  who: string,
  player: Player,
  { sapsPoisoned }: Pick<LandedBlow, "sapsPoisoned">,
  events: MatchEvent[],
): Player {
  const isSapped = sapsPoisoned === true && player.ailment?.kind === "poisoned";

  if (!isSapped || player.sapped >= SAP.most) {
    return player;
  }

  const sapped = { ...player, sapped: player.sapped + 1 };
  const most = mostHealthOf(sapped);
  const { x, z } = player;

  events.push({ kind: "sapped", who, health: mostHealthOf(player) - most, x, z });

  return { ...sapped, health: Math.min(player.health, most) };
}

/** If this boss takes some of the most health of people while it stands. */
export function isSapping(kind: EnemyKind): boolean {
  return [...ENEMIES[kind].attacks, ...(outburstOf(kind)?.attacks ?? [])].some(
    (attack) => ATTACKS[attack].sapsPoisoned !== undefined,
  );
}

/** Who took it fell, and everybody can have all their health again. */
export function endSap(players: Map<string, Player>, defeated: EnemyKind): void {
  if (!isSapping(defeated)) {
    return;
  }

  for (const [id, player] of players) {
    players.set(id, { ...player, sapped: 0 });
  }
}

/** Who steps on the mud is poisoned for as long as they stay there. A roll passes over it. */
export function soakFeet(
  players: Map<string, Player>,
  puddles: readonly Puddle[],
  events: MatchEvent[],
): void {
  for (const [who, player] of players) {
    const isSoaking = canBeHurt(player) && !isDodging(player) && isOnMud(player, puddles);
    // There is no body left to poison while it is only sheets.
    const soaked = isSoaking && player.action.kind !== "paperSwarm" ? soakPlayer(player) : player;

    if (soaked === player) {
      continue;
    }

    players.set(who, soaked);

    if (player.ailment === null) {
      events.push({ kind: "afflicted", who, ailment: "poisoned", x: player.x, z: player.z });
    }
  }
}
