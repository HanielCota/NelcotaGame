import type { Enemy } from "../../enemies/enemy";
import type { Fight } from "../../fight";
import type { MatchEvent } from "../../match-event";
import { type Command, STANDING } from "../../players/command";
import { FULL_HEALTH, type Player, POWER_TO_FILL } from "../../players/player";
import { stepsIn } from "../../time";
import { meet, standAt } from "../eclipse/test-mage";

export const FULL = { power: POWER_TO_FILL.gravityMage };

/** The gravity mage in the open field, looking to the south. */
export function meetNiri(enemies: readonly Enemy[], more: Partial<Player> = {}): Fight {
  return meet(enemies, { hero: "gravityMage", health: FULL_HEALTH, ...more });
}

/** Somebody light, who does nothing for a long time. */
export function cashewAt(x: number, z: number, more: Partial<Enemy> = {}, id = "enemy-0"): Enemy {
  return standAt(id, "cashew", { x, z }, { health: 500, ...more });
}

/** Goes on with the same command for a while, and asks for its wants only once. */
export function keep(fight: Fight, seconds: number, more: Partial<Command>): MatchEvent[] {
  const { wants = [], ...held } = more;

  fight.wish("ana", { ...STANDING, ...held, wants });

  return Array.from({ length: stepsIn(seconds) }, () => {
    const events = fight.step();

    fight.wish("ana", { ...STANDING, ...held });

    return events;
  }).flat();
}
