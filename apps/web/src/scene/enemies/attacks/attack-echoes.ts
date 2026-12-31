import { ATTACKS, ENEMIES } from "@nelcota/game";

import { FLASH_SECONDS } from "../../training/danger-mark";
import type { ShownEnemy } from "../stance";
import type { AttackEcho } from "./coming-blows";

export interface AttackEchoes {
  /** What is left of the attacks that these enemies have just finished. */
  listen: (enemies: readonly ShownEnemy[], seconds: number) => readonly AttackEcho[];
}

/** If something held it before the end: what had not landed never lands. */
function isStopped({ action, kind }: ShownEnemy): boolean {
  return action.kind === "frozen" || (action.kind === "dying" && !ENEMIES[kind].explodes);
}

function isShining({ enemy: { action, actionSeconds } }: AttackEcho): boolean {
  return action.kind === "attack" && actionSeconds < ATTACKS[action.attack].seconds + FLASH_SECONDS;
}

/**
 * Most attacks end in the instant of their last blow, and its light would be cut with them. This
 * remembers each attack for a moment more.
 */
export function createAttackEchoes(): AttackEchoes {
  const attacking = new Map<string, ShownEnemy>();
  let echoes: readonly AttackEcho[] = [];

  /** The echo of the attack that this enemy was doing in the last picture, if it is over now. */
  function endOf(enemy: ShownEnemy): AttackEcho[] {
    const before = attacking.get(enemy.id);

    return before === undefined || enemy.action.kind === "attack"
      ? []
      : [{ enemy: before, stoppedAt: isStopped(enemy) ? before.actionSeconds : null }];
  }

  return {
    listen(enemies, seconds) {
      echoes = [...echoes, ...enemies.flatMap(endOf)]
        .map(({ enemy, stoppedAt }) => ({
          enemy: { ...enemy, actionSeconds: enemy.actionSeconds + seconds },
          stoppedAt,
        }))
        .filter(isShining);

      attacking.clear();

      for (const enemy of enemies) {
        if (enemy.action.kind === "attack") {
          attacking.set(enemy.id, enemy);
        }
      }

      return echoes;
    },
  };
}
