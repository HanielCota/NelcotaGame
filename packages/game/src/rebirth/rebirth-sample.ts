import type { Action } from "../combat/action";
import { Horde } from "../enemies/horde";
import { Fight } from "../fight";
import type { GroundPoint } from "../geometry/shapes";
import type { MatchEvent } from "../match-event";
import { NO_KIT, type Player } from "../players/player";
import { stepsIn } from "../time";
import { HAUL } from "./haul";
import { hearthOf, isBesideHearth } from "./hearth";

export const HEARTH = hearthOf(1);
export const FALLEN: Action = { kind: "fallen", steps: stepsIn(2) };
/** Who enters in these matches. */
export const HERO = { hero: "swordswoman", ...NO_KIT } as const;

export function gather(names: readonly string[], horde = new Horde([])): Fight {
  const fight = new Fight(1, horde);

  for (const name of names) {
    fight.enter(name, "ranch", HERO);
  }

  return fight;
}

export function playerOf(fight: Fight, id: string): Player {
  const player = fight.players.get(id);

  if (player === undefined) {
    throw new Error(`"${id}" is not in the match.`);
  }

  return player;
}

export function fall(fight: Fight, id: string, action: Action = FALLEN): void {
  fight.place(id, { ...playerOf(fight, id), health: 0, action });
}

export function send(fight: Fight, id: string, { x, z }: GroundPoint): void {
  fight.place(id, { ...playerOf(fight, id), x, z });
}

export function run(fight: Fight, seconds: number): MatchEvent[] {
  return Array.from({ length: stepsIn(seconds) }, () => fight.step()).flat();
}

export function whoRose(events: readonly MatchEvent[]): string[] {
  return events.flatMap((event) => (event.kind === "rose" ? [event.who] : []));
}

/** Somebody falls, and the cats take them to the campfire. Alone, they stand as soon as they get there. */
export function beCarried(fight: Fight, id = "ana"): MatchEvent[] {
  fall(fight, id);

  return run(fight, HAUL.seconds + 0.1);
}

export function isInBed(fight: Fight, id: string): boolean {
  const player = playerOf(fight, id);

  return player.action.kind === "fallen" && isBesideHearth(HEARTH, player);
}
