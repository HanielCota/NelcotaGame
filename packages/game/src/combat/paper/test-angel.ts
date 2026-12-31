import type { Enemy } from "../../enemies/enemy";
import type { Fight } from "../../fight";
import type { MatchEvent } from "../../match-event";
import { type Command, STANDING } from "../../players/command";
import { FULL_HEALTH, HERO_STATS, type Player } from "../../players/player";
import { stepsIn } from "../../time";
import { HERE, meet, standAt } from "../eclipse/test-mage";

export const FULL = { power: HERO_STATS.paperAngel.power };
/** To the south of him, where nothing stands. */
export const SOUTH = { x: HERE.x, z: HERE.z + 4 };
/** It rests for so long that it does nothing in a test. */
export const REST = { action: { kind: "rest", steps: -9999 } } as const;

/** The paper angel in the open field, looking to the south. */
export function meetNiri(enemies: readonly Enemy[], more: Partial<Player> = {}): Fight {
  return meet(enemies, { hero: "paperAngel", health: FULL_HEALTH, ...foldedAt(HERE), ...more });
}

/** The body of somebody who has just arrived in a place. */
function foldedAt({ x, z }: { x: number; z: number }): Pick<Player, "paper"> {
  return {
    paper: { flight: "grounded", floor: { x, z }, torn: 0, rebuildWait: 0, oceanSteps: 0 },
  };
}

/** Somebody light, who does nothing for a long time. */
export function cashewAt(x: number, z: number, more: Partial<Enemy> = {}, id = "enemy-0"): Enemy {
  return standAt(id, "cashew", { x, z }, { health: 500, ...REST, ...more });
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
