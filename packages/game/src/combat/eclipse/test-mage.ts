import { type Enemy, hangEnemy } from "../../enemies/enemy";
import { Horde } from "../../enemies/horde";
import type { EnemyKind } from "../../enemies/traits";
import { Fight } from "../../fight";
import { type GroundPoint, pointAhead } from "../../geometry/shapes";
import { PLACES } from "../../map/places";
import type { MatchEvent } from "../../match-event";
import { type Command, STANDING, type Want } from "../../players/command";
import { HERO_STATS, placePlayer, type Player } from "../../players/player";
import { stepsIn } from "../../time";
import type { StrikeKind } from "../strikes";
import { newSeal } from "./moon-seal";

export const HERE: GroundPoint = PLACES.stoneCircle;
export const FULL = { power: HERO_STATS.eclipseMage.power };
/** The seal of who has four sides, as the stone cashew. */
export const SEALED = { seal: newSeal({ kind: "stoneCashew" }) };

export type EventOf<Kind extends MatchEvent["kind"]> = Extract<MatchEvent, { kind: Kind }>;

export function standAt(
  id: string,
  kind: EnemyKind,
  home: GroundPoint,
  more: Partial<Enemy>,
): Enemy {
  const fruit = hangEnemy({
    id,
    kind,
    phase: 1,
    home,
    perch: { ...home, height: 2 },
    heading: 0,
  });

  // Inside the ice nobody walks or strikes, so only her skills change the fight.
  return { ...fruit, height: 0, action: { kind: "frozen", steps: 0, seconds: 60 }, ...more };
}

/** Somebody this far to the south, and this far to the east. */
export function stand(meters: number, more: Partial<Enemy> = {}, aside = 0, id = "enemy-0"): Enemy {
  const { x, z } = pointAhead(HERE, 0, meters);

  return standAt(id, "stoneCashew", { x: x + aside, z }, more);
}

/** The mage in the open field, looking to the south. */
export function meet(enemies: readonly Enemy[], more: Partial<Player> = {}): Fight {
  const fight = new Fight(1, new Horde(enemies));

  fight.place("ana", { ...placePlayer(HERE, { hero: "eclipseMage" }), ...more });

  return fight;
}

export function enemyOf(fight: Fight, id = "enemy-0"): Enemy {
  const enemy = fight.enemies.find((one) => one.id === id);

  if (enemy === undefined) {
    throw new Error(`The fight has no "${id}".`);
  }

  return enemy;
}

export function playerOf(fight: Fight): Player {
  const player = fight.players.get("ana");

  if (player === undefined) {
    throw new Error("Ana left the fight.");
  }

  return player;
}

export function run(fight: Fight, seconds: number): MatchEvent[] {
  return Array.from({ length: stepsIn(seconds) }, () => fight.step()).flat();
}

export function press(
  fight: Fight,
  want: Want,
  seconds: number,
  more: Partial<Command> = {},
): MatchEvent[] {
  fight.wish("ana", { ...STANDING, ...more, wants: [want] });

  return run(fight, seconds);
}

/** Takes an enemy out of its place, as the wind of a friend does. */
export function carry(fight: Fight, id: string, meters: number): void {
  Object.assign(enemyOf(fight, id), { x: enemyOf(fight, id).x + meters });
}

/** Goes on asking for the same thing, as who holds a button. */
export function hold(fight: Fight, seconds: number, more: Partial<Command>): MatchEvent[] {
  return Array.from({ length: stepsIn(seconds) }, () => {
    fight.wish("ana", { ...STANDING, wants: ["swing"], ...more });

    return fight.step();
  }).flat();
}

export function hitsOf(events: readonly MatchEvent[], strike: StrikeKind): EventOf<"hit">[] {
  return events.filter((event) => event.kind === "hit").filter((hit) => hit.strike === strike);
}

export function foesOf(events: readonly MatchEvent[], strike: StrikeKind): string[] {
  return hitsOf(events, strike).map(({ foe }) => foe);
}

export function landingsOf(events: readonly MatchEvent[], strike: StrikeKind): EventOf<"landed">[] {
  return events
    .filter((event) => event.kind === "landed")
    .filter((landing) => landing.strike === strike);
}
