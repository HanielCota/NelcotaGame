import type { Action } from "../combat/action";
import { Horde } from "../enemies/horde";
import { Fight } from "../fight";
import type { GroundPoint } from "../geometry/shapes";
import type { MatchEvent } from "../match-event";
import { STANDING } from "../players/command";
import { NO_KIT, type Player } from "../players/player";
import { stepsIn } from "../time";
import { altarOf } from "./altar";

export const SUN = altarOf(1);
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

/** Somebody alone falls and asks to stand again. */
export function riseAlone(fight: Fight, id = "ana"): MatchEvent[] {
  fall(fight, id);
  fight.wish(id, { ...STANDING, wants: ["rise"] });

  return fight.step();
}
