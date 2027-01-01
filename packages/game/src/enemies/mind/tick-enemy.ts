import { stepSeal } from "../../combat/eclipse/moon-seal";
import type { Enemy } from "../enemy";

/** The action and every effect on this enemy advance by a single step. */
export function tickEnemy(enemy: Enemy): Enemy {
  return {
    ...enemy,
    chillSteps: Math.max(enemy.chillSteps - 1, 0),
    bleedSteps: Math.max(enemy.bleedSteps - 1, 0),
    burnSteps: Math.max(enemy.burnSteps - 1, 0),
    blazeSteps: Math.max(enemy.blazeSteps - 1, 0),
    slowSteps: Math.max(enemy.slowSteps - 1, 0),
    sunkSteps: Math.max(enemy.sunkSteps - 1, 0),
    outburstWait: enemy.outburstWait === null ? null : Math.max(enemy.outburstWait - 1, 0),
    seal: stepSeal(enemy.seal),
    action: { ...enemy.action, steps: enemy.action.steps + 1 },
  };
}
