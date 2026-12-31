import { type Enemy, type GroundPoint, type MatchEvent, metersBetween } from "@nelcota/game";

/** Farther than this, the fight with somebody is over. */
const FIGHT_METERS = 14;

type Foe = Pick<Enemy, "id" | "x" | "z" | "action">;

function isInFight(foe: Foe, player: GroundPoint): boolean {
  return (
    foe.action.kind !== "gone" &&
    foe.action.kind !== "hanging" &&
    metersBetween(player, foe) < FIGHT_METERS
  );
}

export interface TargetPicker {
  /** Forgets everybody, because the enemies of the next match have the same names. */
  start: () => void;
  /** The last enemy that somebody hit, and not one that only still bleeds, until it dies or stays behind. */
  pick: <Any extends Foe>(
    events: readonly MatchEvent[],
    enemies: readonly Any[],
    player: GroundPoint,
  ) => Any | null;
}

/** Finds the enemy that somebody is fighting. */
export function createTargetPicker(me: string): TargetPicker {
  let held: string | null = null;

  return {
    start() {
      held = null;
    },
    pick(events, enemies, player) {
      for (const event of events) {
        if (
          event.kind === "hit" &&
          event.who === me &&
          event.strike !== "bleeding" &&
          enemies.some(({ id }) => id === event.foe)
        ) {
          held = event.foe;
        }
      }

      const target = enemies.find((enemy) => enemy.id === held && isInFight(enemy, player)) ?? null;

      held = target?.id ?? null;

      return target;
    },
  };
}
