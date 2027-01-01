import type { AttackKind } from "../attacks/attacks";
import { type Enemy, isMarked } from "../enemy";
import { outburstOf } from "../traits";

/** After its great moment, a boss fights for this long before the next one. */
export const OUTBURST_WAIT_SECONDS = 20;

/** The first attack of its great moment, when it is time for it. */
export function dueOutburst({
  kind,
  isAngry,
  outburstWait,
}: Pick<Enemy, "kind" | "isAngry" | "outburstWait">): AttackKind | null {
  const isReady = isAngry && (outburstWait ?? 0) === 0;

  return isReady ? (outburstOf(kind)?.attacks[0] ?? null) : null;
}

/** What comes right after this attack of a great moment. Null when it was the last one. */
export function nextInOutburst(
  { kind }: Pick<Enemy, "kind">,
  attack: AttackKind,
): AttackKind | null {
  const attacks = outburstOf(kind)?.attacks ?? [];

  return attacks[attacks.indexOf(attack) + 1] ?? null;
}

export function isOutburst({ kind }: Pick<Enemy, "kind">, attack: AttackKind): boolean {
  return outburstOf(kind)?.attacks.includes(attack) ?? false;
}

/** Nothing hurts a boss in the middle of its great moment, so it always goes to its end. */
export function isUntouchable({ kind, action }: Pick<Enemy, "kind" | "action">): boolean {
  return isMarked(action) && isOutburst({ kind }, action.attack);
}

/** Who still owes the first one does not fall before it, no matter how strong the group is. */
export function leastHealthOf({
  kind,
  outburstWait,
}: Pick<Enemy, "kind" | "outburstWait">): number {
  return outburstOf(kind) !== null && outburstWait === null ? 1 : 0;
}
