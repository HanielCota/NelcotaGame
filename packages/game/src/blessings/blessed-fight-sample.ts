import { SWINGS } from "../combat/skills";
import { type Enemy, hangEnemy } from "../enemies/enemy";
import { Horde } from "../enemies/horde";
import { type EnemyKind } from "../enemies/traits";
import { Fight } from "../fight";
import { type GroundPoint, pointAhead } from "../geometry/shapes";
import { PLACES } from "../map/places";
import type { MatchEvent } from "../match-event";
import type { Phase } from "../phase";
import { STANDING, type Want } from "../players/command";
import { NO_KIT, placePlayer, type Player } from "../players/player";
import { stepsIn } from "../time";
import { type Blessing, type Gifts, NO_GIFTS } from "./blessings";

export const HERE = PLACES.stoneCircle;
export const HERO = { hero: "swordswoman", ...NO_KIT } as const;

export function having(...taken: Blessing[]): Gifts {
  return { ...NO_GIFTS, taken };
}

/** An enemy on its feet, that stays there. */
export function stand(
  kind: EnemyKind,
  place: GroundPoint,
  { id = "enemy", health = 1000 } = {},
): Enemy {
  const fruit = hangEnemy({
    id,
    kind,
    phase: 1,
    home: place,
    perch: { ...place, height: 2 },
    heading: 0,
  });

  return { ...fruit, health, height: 0, action: { kind: "rest", steps: 0 } };
}

/** Ana, before enemies that she reaches, and Bia, who is at the ranch. */
export function meet(enemies: readonly Enemy[], gifts: Gifts = NO_GIFTS, phase: Phase = 1): Fight {
  const fight = new Fight(phase, new Horde(enemies));

  fight.enter("ana", "ranch", HERO);
  fight.enter("bia", "ranch", HERO);
  fight.place("ana", { ...placePlayer(HERE, { gifts }), safeSteps: stepsIn(60) });

  return fight;
}

export function run(fight: Fight, steps: number, wants: readonly Want[] = []): MatchEvent[] {
  fight.wish("ana", { ...STANDING, wants });

  return Array.from({ length: steps }, () => fight.step()).flat();
}

export const SWING_STEPS = stepsIn(SWINGS[0].landsAt) + 1;

export function damagesOf(events: readonly MatchEvent[], strike: string): number[] {
  return events.flatMap((event) =>
    event.kind === "hit" && event.strike === strike ? [event.damage] : [],
  );
}

export function giftsOf(fight: Fight, id: string): Gifts | undefined {
  return fight.players.get(id)?.gifts;
}

export function before(meters = 1.2): GroundPoint {
  return pointAhead(HERE, 0, meters);
}

/** Ana, as she is now. */
export function anaOf(fight: Fight): Player {
  const ana = fight.players.get("ana");

  if (ana === undefined) {
    throw new Error("Ana is not in the match.");
  }

  return ana;
}
