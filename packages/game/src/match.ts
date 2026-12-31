import type { Blessing } from "./blessings/blessings";
import { Fight, type TakeDrink } from "./fight";
import type { PlaceName } from "./map/places";
import type { MatchEvent } from "./match-event";
import type { Phase } from "./phase";
import type { Body } from "./players/body";
import { cleanCommand, type Command } from "./players/command";
import type { HeroKind } from "./players/hero";
import { type Kit, NO_KIT, type Player } from "./players/player";
import { isFallen } from "./players/vitals/health";
import type { Surroundings } from "./surroundings";
import type { Tally } from "./tallies";

/** One game in progress. It has no clock: who holds it decides when each step happens. */
export interface Match {
  /** Without a kit, it is somebody who never bought anything. */
  join: (id: string, place: PlaceName, hero: HeroKind, kit?: Kit) => void;
  leave: (id: string) => void;
  /**
   * Takes somebody to another place of the map, standing. The trip does not heal, and who fell has
   * to rise first.
   */
  travel: (id: string, place: PlaceName) => void;
  /** How many drinks somebody still has, when they also spend them somewhere else. */
  restock: (id: string, drinks: number) => void;
  /** Somebody chooses one of the blessings that they are offered. Any other one is ignored. */
  bless: (id: string, blessing: Blessing) => void;
  /**
   * What somebody wants from now on. The walk holds until the next command. Who sees the match some
   * steps in the past says how many, so a blow lands on them when they see it.
   */
  command: (id: string, command: Command, delay?: number) => void;
  /** Moves the whole match by 1/60 of a second, and tells what happened. */
  step: () => MatchEvent[];
  findPlayer: (id: string) => Player | undefined;
  /** The player and what they still wait for, which is all that a guess of their next steps needs. */
  findBody: (id: string) => Body | undefined;
  readSurroundings: () => Surroundings;
  /** What each person did, by their id, once the match is won. Null until then. */
  readResults: () => ReadonlyMap<string, Tally> | null;
}

/**
 * It starts in the first phase, unless who holds it wants to begin farther. The same seed and the same
 * commands always give the same match.
 */
export function createMatch(phase: Phase = 1, seed = 1, takeDrink?: TakeDrink): Match {
  const fight = new Fight(phase, undefined, seed);

  function requirePlayer(id: string): Player {
    const player = fight.players.get(id);

    if (player === undefined) {
      throw new Error(`Nobody in this match has the id "${id}".`);
    }

    return player;
  }

  return {
    join(id, place, hero, kit = NO_KIT) {
      if (fight.players.has(id)) {
        throw new Error(`"${id}" is already in this match.`);
      }

      fight.enter(id, place, { hero, ...kit });
    },
    leave(id) {
      fight.remove(id);
    },
    travel(id, place) {
      const player = requirePlayer(id);
      const { health, breathlessSteps, stamina, windedSteps, ailment, resistSteps } = player;

      if (isFallen(player)) {
        return;
      }

      fight.place(id, {
        ...fight.arrive(id, place, player),
        health,
        breathlessSteps,
        stamina,
        windedSteps,
        ailment,
        resistSteps,
      });
    },
    restock(id, drinks) {
      fight.restock(id, drinks);
    },
    bless(id, blessing) {
      requirePlayer(id);
      fight.bless(id, blessing);
    },
    command(id, command, delay) {
      requirePlayer(id);
      fight.wish(id, cleanCommand(command), delay);
    },
    step: () => fight.step(takeDrink),
    findPlayer: (id) => fight.players.get(id),
    findBody: (id) => fight.readBody(id),
    readSurroundings: () => fight.readSurroundings(),
    readResults: () => fight.results,
  };
}
