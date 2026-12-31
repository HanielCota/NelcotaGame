import { type AttackKind } from "../attacks/attacks";
import { WILD_PARTS } from "../attacks/bosses/wild-attacks";
import { type BossPart, type Enemy, fullHealthOf } from "../enemy";
import { ENEMIES } from "../traits";

/** A boss gets angry when only this share of its health is left. */
const ANGRY_SHARE = 0.5;

/** Without its feet on the ground, or inside the ice, it waits to roar. */
const HOLDS_ROAR: ReadonlySet<Enemy["action"]["kind"]> = new Set([
  "attack",
  "lifted",
  "frozen",
  "rising",
]);

/** The part of a fight that this much health belongs to. */
function partIn(enemy: Enemy): BossPart {
  const share = enemy.health / fullHealthOf(enemy);

  if (share > 2 / 3) {
    return 1;
  }

  return share > 1 / 3 ? 2 : 3;
}

/** What it knows how to do now. */
export function attacksOf({ kind, part }: Pick<Enemy, "kind" | "part">): readonly AttackKind[] {
  return ENEMIES[kind].isRooted ? WILD_PARTS[part] : ENEMIES[kind].attacks;
}

/** What changes in an enemy when it lost enough health. Null when nothing does. */
function changeOf(enemy: Enemy): Pick<Enemy, "isAngry" | "part"> | null {
  const { kind, isAngry, part, health } = enemy;

  if (ENEMIES[kind].isRooted) {
    const now = partIn(enemy);

    return now > part ? { part: now, isAngry: now === 3 } : null;
  }

  return !isAngry && health <= fullHealthOf(enemy) * ANGRY_SHARE ? { part, isAngry: true } : null;
}

/**
 * The enemy as it starts to roar, or null when it has no reason to. Only with its feet on the ground:
 * a leap that already left goes on to its end, and ice holds the roar too.
 */
export function roarOf(enemy: Enemy): Enemy | null {
  const { kind, health, action } = enemy;
  const isHeld = HOLDS_ROAR.has(action.kind);

  if (!ENEMIES[kind].isBoss || health === 0 || isHeld) {
    return null;
  }

  const change = changeOf(enemy);

  return change === null ? null : { ...enemy, ...change, action: { kind: "roar", steps: 0 } };
}
