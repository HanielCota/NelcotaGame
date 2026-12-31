import { findBoss, isLastBoss, ROSTERS } from "./enemies/bosses";
import type { BossKind, EnemyKind } from "./enemies/traits";
import { nextPhase, type Phase, PHASE_REST_SECONDS, VICTORY_REST_SECONDS } from "./phase";
import { stepsIn } from "./time";

/** How far a match is from the end of its phase. */
export class PhaseProgress {
  readonly phase: Phase;
  /** Each boss counts once for everybody, even after it comes back. */
  defeatedBosses: readonly BossKind[] = [];
  /** Steps since the last boss was defeated. */
  private restedSteps = 0;

  constructor(phase: Phase) {
    this.phase = phase;
  }

  /** Nobody takes the phase away from who defeated its last boss. */
  get hasFallenLast(): boolean {
    return this.defeatedBosses.some(isLastBoss);
  }

  /** The last king fell, and everybody already saw it. */
  get isWon(): boolean {
    return nextPhase(this.phase) === null && this.restedSteps >= stepsIn(VICTORY_REST_SECONDS);
  }

  /** The last king of the match fell, and there is nobody left to fight. */
  get isDecided(): boolean {
    return nextPhase(this.phase) === null && this.hasFallenLast;
  }

  /** True when this one was missing, and the king has nobody else to wait for. */
  count(enemy: EnemyKind): boolean {
    const boss = findBoss(enemy);

    if (boss === null || this.defeatedBosses.includes(boss)) {
      return false;
    }

    this.defeatedBosses = [...this.defeatedBosses, boss];

    return ROSTERS[this.phase].minis.every((mini) => this.defeatedBosses.includes(mini));
  }

  /** Lets one step pass. Gives the next phase when it is time for it, and null until then. */
  step(): Phase | null {
    if (!this.hasFallenLast) {
      return null;
    }

    const next = nextPhase(this.phase);

    this.restedSteps += 1;

    return this.restedSteps >= stepsIn(PHASE_REST_SECONDS) ? next : null;
  }
}
