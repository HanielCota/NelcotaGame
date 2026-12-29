import type { Enemy, GroundPoint, MatchEvent } from "@nelcota/game";

/** Farther than this, the fight with somebody is over. */
const FIGHT_METERS = 14;

type Foe = Pick<Enemy, "id" | "x" | "z" | "action">;

function isInFight({ x, z, action }: Foe, player: GroundPoint): boolean {
  return (
    action.kind !== "gone" &&
    action.kind !== "hanging" &&
    Math.hypot(x - player.x, z - player.z) < FIGHT_METERS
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
