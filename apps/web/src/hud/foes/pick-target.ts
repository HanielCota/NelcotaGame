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

/** The enemy that somebody is fighting: the last one they hit, until it dies or stays behind. */
export function createTargetPicker(
  me: string,
): <Any extends Foe>(
  events: readonly MatchEvent[],
  enemies: readonly Any[],
  player: GroundPoint,
) => Any | null {
  let held: string | null = null;

  return (events, enemies, player) => {
    for (const event of events) {
      if (event.kind === "hit" && event.who === me && enemies.some(({ id }) => id === event.foe)) {
        held = event.foe;
      }
    }

    const target = enemies.find((enemy) => enemy.id === held && isInFight(enemy, player)) ?? null;

    held = target?.id ?? null;

    return target;
  };
}
